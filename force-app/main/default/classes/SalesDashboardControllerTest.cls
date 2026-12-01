@IsTest
private class SalesDashboardControllerTest {
    private static final Date YEAR_START = Date.newInstance(Date.today().year(), 1, 1);
    private static final Date YEAR_END = Date.newInstance(Date.today().year(), 12, 31);

    @TestSetup
    static void setup() {
        Account acc = new Account(Name = 'Dashboard Test Co');
        insert acc;
        Integer y = Date.today().year();
        insert new List<Opportunity>{
            new Opportunity(
                Name = 'Won Jan',
                AccountId = acc.Id,
                StageName = 'Closed Won',
                Amount = 1000,
                CloseDate = Date.newInstance(y, 1, 15)
            ),
            new Opportunity(
                Name = 'Won Feb',
                AccountId = acc.Id,
                StageName = 'Closed Won',
                Amount = 3000,
                CloseDate = Date.newInstance(y, 2, 10)
            ),
            new Opportunity(
                Name = 'Lost Feb',
                AccountId = acc.Id,
                StageName = 'Closed Lost',
                Amount = 500,
                CloseDate = Date.newInstance(y, 2, 20)
            ),
            new Opportunity(
                Name = 'Open Prospect',
                AccountId = acc.Id,
                StageName = 'Prospecting',
                Amount = 2000,
                CloseDate = Date.newInstance(y, 6, 1)
            ),
            new Opportunity(
                Name = 'Open Negotiation',
                AccountId = acc.Id,
                StageName = 'Negotiation/Review',
                Amount = 4000,
                CloseDate = Date.newInstance(y, 7, 1)
            ),
            new Opportunity(
                Name = 'No amount',
                AccountId = acc.Id,
                StageName = 'Prospecting',
                CloseDate = Date.newInstance(y, 8, 1)
            ),
            new Opportunity(
                Name = 'Last year',
                AccountId = acc.Id,
                StageName = 'Closed Won',
                Amount = 9999,
                CloseDate = Date.newInstance(y - 1, 5, 1)
            )
        };
    }

    @IsTest
    static void kpisForCurrentYear() {
        SalesDashboardController.DashboardData d = SalesDashboardController.getDashboardData(
            YEAR_START,
            YEAR_END,
            null,
            null
        );
        Assert.areEqual(6000, d.openPipeline);
        Assert.areEqual(3, d.openCount);
        Assert.areEqual(4000, d.wonAmount);
        Assert.areEqual(2, d.wonCount);
        Assert.areEqual(1, d.lostCount);
        Assert.areEqual(66.7, d.winRate);
        Assert.areEqual(2000, d.averageDealSize);
    }

    @IsTest
    static void stagesFollowPicklistOrder() {
        SalesDashboardController.DashboardData d = SalesDashboardController.getDashboardData(
            YEAR_START,
            YEAR_END,
            null,
            null
        );
        List<String> labels = new List<String>();
        for (SalesDashboardController.Point p : d.byStage) {
            labels.add(p.label);
        }
        Assert.isTrue(labels.indexOf('Prospecting') < labels.indexOf('Closed Won'), String.join(labels, ','));
        Assert.areEqual(4, labels.size());
    }

    @IsTest
    static void wonByMonthIsChronological() {
        SalesDashboardController.DashboardData d = SalesDashboardController.getDashboardData(
            YEAR_START,
            YEAR_END,
            null,
            null
        );
        Assert.areEqual(2, d.wonByMonth.size());
        Assert.isTrue(d.wonByMonth[0].label.startsWith('Jan'));
        Assert.areEqual(1000, d.wonByMonth[0].amount);
        Assert.areEqual(3000, d.wonByMonth[1].amount);
    }

    @IsTest
    static void ownerAndStageFilters() {
        SalesDashboardController.DashboardData mine = SalesDashboardController.getDashboardData(
            null,
            null,
            UserInfo.getUserId(),
            'Closed Won'
        );
        Assert.areEqual(3, mine.wonCount, 'No date filter includes last year');
        Assert.areEqual(0, mine.openCount);
        Assert.areEqual(100, mine.winRate);
    }

    @IsTest
    static void emptyResultHasZeroes() {
        SalesDashboardController.DashboardData d = SalesDashboardController.getDashboardData(
            Date.newInstance(2000, 1, 1),
            Date.newInstance(2000, 12, 31),
            null,
            null
        );
        Assert.areEqual(0, d.winRate);
        Assert.areEqual(0, d.averageDealSize);
        Assert.isTrue(d.byStage.isEmpty());
    }

    @IsTest
    static void invalidDateRangeThrows() {
        try {
            SalesDashboardController.getDashboardData(YEAR_END, YEAR_START, null, null);
            Assert.fail('Expected AuraHandledException');
        } catch (AuraHandledException e) {
            Assert.isTrue(e.getMessage().contains('Start date'));
        }
    }

    @IsTest
    static void drillDownByStage() {
        List<Opportunity> rows = SalesDashboardController.getOpportunities(
            YEAR_START,
            YEAR_END,
            null,
            null,
            'Prospecting'
        );
        Assert.areEqual(2, rows.size());
        Assert.areEqual('Open Prospect', rows[0].Name, 'Sorted by amount, nulls last');
        Assert.areEqual('Dashboard Test Co', rows[0].Account.Name);
    }

    @IsTest
    static void drillDownWithoutStageUsesFilters() {
        List<Opportunity> rows = SalesDashboardController.getOpportunities(YEAR_START, YEAR_END, null, null, null);
        Assert.areEqual(6, rows.size());
    }

    @IsTest
    static void drillDownInvalidRangeThrows() {
        try {
            SalesDashboardController.getOpportunities(YEAR_END, YEAR_START, null, null, null);
            Assert.fail('Expected AuraHandledException');
        } catch (AuraHandledException e) {
            Assert.isNotNull(e.getMessage());
        }
    }

    @IsTest
    static void filterOptions() {
        SalesDashboardController.FilterOptions o = SalesDashboardController.getFilterOptions();
        Assert.areEqual(1, o.owners.size());
        Assert.areEqual(UserInfo.getUserId(), o.owners[0].value);
        Assert.isFalse(o.stages.isEmpty());
    }

    @IsTest
    static void filterWithoutConditions() {
        OpportunityFilter f = new OpportunityFilter(null, null, null, '  ');
        Assert.areEqual(' WHERE Id != null', f.whereClause());
        Assert.isTrue(f.binds.isEmpty());
    }

    @IsTest
    static void respectsUserMode() {
        User reader = TestUsers.minimumAccessUser();
        if (reader == null) {
            return; // profile not available in this org edition
        }
        System.runAs(reader) {
            try {
                SalesDashboardController.getDashboardData(YEAR_START, YEAR_END, null, null);
                Assert.fail('A user without Opportunity access must not see data');
            } catch (AuraHandledException e) {
                Assert.isNotNull(e.getMessage());
            }
        }
    }
}
