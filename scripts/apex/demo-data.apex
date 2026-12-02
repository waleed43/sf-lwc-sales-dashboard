// Clearly fake demo data. Every record name starts with "Demo".
// Run with: sf apex run --file scripts/apex/demo-data.apex
List<Account> accs = new List<Account>{
    new Account(
        Name = 'Demo - Northwind Traders',
        Industry = 'Retail',
        Rating = 'Warm',
        Website = 'https://www.northwind.example/'
    ),
    new Account(Name = 'Demo - Contoso Health', Industry = 'Healthcare', Rating = 'Warm', Website = 'contoso.example'),
    new Account(
        Name = 'Demo - Fabrikam Logistics',
        Industry = 'Transportation',
        Rating = 'Cold',
        Website = 'HTTP://Fabrikam.example'
    ),
    new Account(Name = 'Demo - Tailspin Software', Industry = 'Technology', Rating = 'Warm')
};
insert accs;

// Opportunities across stages and months (for the Sales Dashboard)
List<String> stages = new List<String>{
    'Prospecting',
    'Qualification',
    'Needs Analysis',
    'Value Proposition',
    'Proposal/Price Quote',
    'Negotiation/Review',
    'Closed Won',
    'Closed Lost'
};
List<Opportunity> opps = new List<Opportunity>();
Integer n = 0;
for (Integer m = 0; m < 6; m++) {
    for (Integer k = 0; k < 4; k++) {
        String stage = stages[Math.mod(n * 3 + m, stages.size())];
        opps.add(
            new Opportunity(
                Name = 'Demo Deal ' + String.valueOf(n + 1).leftPad(2, '0'),
                AccountId = accs[Math.mod(n, accs.size())].Id,
                StageName = stage,
                Amount = 5000 + Math.mod(n * 3700, 42000),
                CloseDate = Date.today().toStartOfMonth().addMonths(-4 + m).addDays(Math.mod(n * 5, 27))
            )
        );
        n++;
    }
}
insert opps;
