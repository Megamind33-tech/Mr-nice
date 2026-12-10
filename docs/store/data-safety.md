# Google Play Data safety form — answers for Little Genius

Play Console → App content → Data safety.

1. **Does your app collect or share any of the required user data types?** → **No.**
   - Reason: by default nothing leaves the device. The optional sync sends data only to a server the *parent* chooses and runs; the developer does not receive it. Google's guidance treats data sent to a server the user controls (not the developer) as not collected by the developer. If you later run a sync server yourself, change this answer: Personal info → Name (optional, app functionality), App activity → Other user-generated content / In-app progress, encrypted in transit (HTTPS), user can request deletion.
   - Google Play Billing data is handled by Google and does not need to be declared by you.
2. **Is all of the user data collected by your app encrypted in transit?** → Not applicable (no collection). If asked: Yes when the parent's server uses HTTPS.
3. **Do you provide a way for users to request that their data is deleted?** → Data lives only on the device; uninstalling deletes it. Parents can also delete a child's profile in the grown-ups area.
4. **Independent security review:** No.
5. **Families policy self-certification:** the app contains no ads, no third-party analytics or advertising SDKs, no location, no account creation for children, purchases behind a parent gate.
