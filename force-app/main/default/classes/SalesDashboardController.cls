/**
 * Apex controller for the salesDashboard LWC.
 * All methods are cacheable (used with @wire), run in USER_MODE (CRUD, FLS and sharing enforced)
 * and use bind variables, so filter values can never inject SOQL.
 */
public with sharing class SalesDashboardController {
    public static final Integer MAX_ROWS = 200;

    public class Option {
        @AuraEnabled
        public String label;
        @AuraEnabled
        public String value;
        public Option(String label, String value) {
            this.label = label;
            this.value = value;
        }
    }

    public class FilterOptions {
        @AuraEnabled
        public List<Option> owners = new List<Option>();
        @AuraEnabled
        public List<Option> stages = new List<Option>();
    }

    public class Point {
        @AuraEnabled
        public String label;
        @AuraEnabled
        public Decimal amount;
        @AuraEnabled
        public Integer count;
        public Point(String label, Decimal amount, Integer count) {
            this.label = label;
            this.amount = amount == null ? 0 : amount;
            this.count = count == null ? 0 : count;
        }
    }

    public class DashboardData {
        @AuraEnabled
        public Decimal openPipeline = 0;
        @AuraEnabled
        public Decimal wonAmount = 0;
        @AuraEnabled
        public Integer openCount = 0;
        @AuraEnabled
        public Integer wonCount = 0;
        @AuraEnabled
        public Integer lostCount = 0;
        /** Won / (won + lost) as a percentage, 0 when nothing is closed. */
        @AuraEnabled
        public Decimal winRate = 0;
        @AuraEnabled
        public Decimal averageDealSize = 0;
        @AuraEnabled
        public List<Point> byStage = new List<Point>();
        @AuraEnabled
        public List<Point> wonByMonth = new List<Point>();
    }

    @AuraEnabled(cacheable=true)
    public static FilterOptions getFilterOptions() {
        FilterOptions result = new FilterOptions();
        for (User u : [
            SELECT Id, Name
            FROM User
            WHERE Id IN (SELECT OwnerId FROM Opportunity)
            WITH USER_MODE
            ORDER BY Name
            LIMIT 200
        ]) {
            result.owners.add(new Option(u.Name, u.Id));
        }
        for (Schema.PicklistEntry e : Opportunity.StageName.getDescribe().getPicklistValues()) {
            if (e.isActive()) {
                result.stages.add(new Option(e.getLabel(), e.getValue()));
            }
        }
        return result;
    }

    @AuraEnabled(cacheable=true)
    public static DashboardData getDashboardData(Date startDate, Date endDate, Id ownerId, String stage) {
        try {
            OpportunityFilter f = new OpportunityFilter(startDate, endDate, ownerId, stage);
            DashboardData d = new DashboardData();
            loadKpis(f, d);
            d.byStage = loadByStage(f);
            d.wonByMonth = loadWonByMonth(f);
            return d;
        } catch (Exception e) {
            throw newAuraException(e);
        }
    }

    /** Drill-down rows. drillStage narrows the list to the stage clicked in the chart. */
    @AuraEnabled(cacheable=true)
    public static List<Opportunity> getOpportunities(
        Date startDate,
        Date endDate,
        Id ownerId,
        String stage,
        String drillStage
    ) {
        try {
            OpportunityFilter f = new OpportunityFilter(
                startDate,
                endDate,
                ownerId,
                String.isBlank(drillStage) ? stage : drillStage
            );
            f.binds.put('maxRows', MAX_ROWS);
            String soql =
                'SELECT Id, Name, Account.Name, Owner.Name, StageName, Amount, CloseDate, Probability ' +
                'FROM Opportunity' +
                f.whereClause() +
                ' ORDER BY Amount DESC NULLS LAST LIMIT :maxRows';
            return (List<Opportunity>) Database.queryWithBinds(soql, f.binds, AccessLevel.USER_MODE);
        } catch (Exception e) {
            throw newAuraException(e);
        }
    }

    private static void loadKpis(OpportunityFilter f, DashboardData d) {
        String soql =
            'SELECT IsClosed closed, IsWon won, SUM(Amount) amt, COUNT(Id) cnt FROM Opportunity' +
            f.whereClause() +
            ' GROUP BY IsClosed, IsWon';
        for (
            AggregateResult ar : (List<AggregateResult>) Database.queryWithBinds(soql, f.binds, AccessLevel.USER_MODE)
        ) {
            Boolean closed = (Boolean) ar.get('closed');
            Boolean won = (Boolean) ar.get('won');
            Decimal amt = ar.get('amt') == null ? 0 : (Decimal) ar.get('amt');
            Integer cnt = (Integer) ar.get('cnt');
            if (!closed) {
                d.openPipeline += amt;
                d.openCount += cnt;
            } else if (won) {
                d.wonAmount += amt;
                d.wonCount += cnt;
            } else {
                d.lostCount += cnt;
            }
        }
        Integer closedCount = d.wonCount + d.lostCount;
        d.winRate = closedCount == 0 ? 0 : (Decimal.valueOf(d.wonCount) * 100 / closedCount).setScale(1);
        d.averageDealSize = d.wonCount == 0 ? 0 : (d.wonAmount / d.wonCount).setScale(2);
    }

    private static List<Point> loadByStage(OpportunityFilter f) {
        String soql =
            'SELECT StageName stage, SUM(Amount) amt, COUNT(Id) cnt FROM Opportunity' +
            f.whereClause() +
            ' GROUP BY StageName';
        Map<String, Point> byStage = new Map<String, Point>();
        for (
            AggregateResult ar : (List<AggregateResult>) Database.queryWithBinds(soql, f.binds, AccessLevel.USER_MODE)
        ) {
            String s = (String) ar.get('stage');
            byStage.put(s, new Point(s, (Decimal) ar.get('amt'), (Integer) ar.get('cnt')));
        }
        // Keep the sales-process order from the picklist, not alphabetical order
        List<Point> ordered = new List<Point>();
        for (Schema.PicklistEntry e : Opportunity.StageName.getDescribe().getPicklistValues()) {
            if (byStage.containsKey(e.getValue())) {
                ordered.add(byStage.remove(e.getValue()));
            }
        }
        ordered.addAll(byStage.values()); // inactive stages that still have data
        return ordered;
    }

    private static List<Point> loadWonByMonth(OpportunityFilter f) {
        String soql =
            'SELECT CALENDAR_YEAR(CloseDate) y, CALENDAR_MONTH(CloseDate) m, SUM(Amount) amt, COUNT(Id) cnt ' +
            'FROM Opportunity' +
            f.whereClause() +
            ' AND IsWon = true' +
            ' GROUP BY CALENDAR_YEAR(CloseDate), CALENDAR_MONTH(CloseDate)' +
            ' ORDER BY CALENDAR_YEAR(CloseDate), CALENDAR_MONTH(CloseDate)';
        List<Point> points = new List<Point>();
        for (
            AggregateResult ar : (List<AggregateResult>) Database.queryWithBinds(soql, f.binds, AccessLevel.USER_MODE)
        ) {
            Date firstOfMonth = Date.newInstance((Integer) ar.get('y'), (Integer) ar.get('m'), 1);
            String label = Datetime.newInstance(firstOfMonth, Time.newInstance(12, 0, 0, 0)).format('MMM yyyy');
            points.add(new Point(label, (Decimal) ar.get('amt'), (Integer) ar.get('cnt')));
        }
        return points;
    }

    private static AuraHandledException newAuraException(Exception e) {
        AuraHandledException ex = new AuraHandledException(e.getMessage());
        ex.setMessage(e.getMessage());
        return ex;
    }
}
