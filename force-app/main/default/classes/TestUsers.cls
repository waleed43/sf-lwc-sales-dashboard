@IsTest
public class TestUsers {
    /**
     * A user on the Minimum Access - Salesforce profile (no Opportunity access).
     * Returns null in orgs that do not have that profile.
     */
    public static User minimumAccessUser() {
        List<Profile> profiles = [
            SELECT Id
            FROM Profile
            WHERE Name = 'Minimum Access - Salesforce'
            LIMIT 1
        ];
        if (profiles.isEmpty()) {
            return null;
        }
        Profile p = profiles[0];
        String unique = String.valueOf(Crypto.getRandomInteger()).replace('-', '');
        User u = new User(
            Alias = 'minacc',
            Email = 'minacc' + unique + '@example.com',
            EmailEncodingKey = 'UTF-8',
            LastName = 'Reader',
            LanguageLocaleKey = 'en_US',
            LocaleSidKey = 'en_US',
            ProfileId = p.Id,
            TimeZoneSidKey = 'America/Los_Angeles',
            Username = 'minacc' + unique + '@example.com.portfolio'
        );
        insert u;
        return u;
    }
}
