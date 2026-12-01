/**
 * Builds a WHERE clause plus a bind map for Database.queryWithBinds.
 * Values never get concatenated into the SOQL string.
 */
public with sharing class OpportunityFilter {
    public Map<String, Object> binds = new Map<String, Object>();
    private final List<String> conditions = new List<String>();

    public OpportunityFilter(Date startDate, Date endDate, Id ownerId, String stage) {
        if (startDate != null && endDate != null && startDate > endDate) {
            throw new IllegalArgumentException('Start date must be on or before end date.');
        }
        if (startDate != null) {
            conditions.add('CloseDate >= :startDate');
            binds.put('startDate', startDate);
        }
        if (endDate != null) {
            conditions.add('CloseDate <= :endDate');
            binds.put('endDate', endDate);
        }
        if (ownerId != null) {
            conditions.add('OwnerId = :ownerId');
            binds.put('ownerId', ownerId);
        }
        if (String.isNotBlank(stage)) {
            conditions.add('StageName = :stage');
            binds.put('stage', stage);
        }
    }

    /** Always returns a WHERE clause so callers can safely append " AND ...". */
    public String whereClause() {
        return conditions.isEmpty() ? ' WHERE Id != null' : ' WHERE ' + String.join(conditions, ' AND ');
    }
}
