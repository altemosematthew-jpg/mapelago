# Submitting Mapelago 1.0, step by step

Everything to paste is in `LISTING.md` and `REVIEW_NOTES.md`. The pictures are in `pictures/`.

## Before you start
1. Open https://mapelago.com/app/ and https://mapelago.com/app/privacy/. Both have to load, because Apple opens them.
2. In App Store Connect, open Business. The Paid Apps agreement has to say Active, with your bank and tax forms done. Without it, Plus can't be sold.
3. Also in Business, check that you're in the Small Business Program (Apple keeps 15% instead of 30%), and answer the EU trader question if it's asked.

## Make the app's record
4. Apps, the plus sign, New App: iOS, name "Mapelago: Daily Map Games", English (U.S.), bundle ID `com.mattaltemose.mapelago`, SKU `mapelago`. If the bundle ID isn't in the list, register it first at developer.apple.com under Identifiers.
5. App Information: subtitle, categories, and the age rating questions (every answer is "None" or "No"). Content rights: yes, it contains third-party content, and you have the rights (open data, listed in the review notes).
6. Pricing and Availability: free, all countries.
7. App Privacy: privacy policy address, then "Data Not Collected". Publish it.

## Make the purchase
8. Monetization, In-App Purchases, the plus sign: Non-Consumable, reference name "Mapelago Plus", product ID `com.mattaltemose.mapelago.plus`. The ID has to match exactly.
9. Price $6.99 (United States as the base). Add the English name and description, turn on Family Sharing, and upload `pictures/iap-review.png` as the review picture.

## Send the build
10. On the Mac: download the `ios-app` branch, and in its folder run `brew install xcodegen`, then `xcodegen && open Mapelago.xcodeproj`. Pick your team under Signing, choose Any iOS Device, then Product, Archive, Distribute App, App Store Connect.
11. Wait for Apple's mail that the build is ready. Then open it from TestFlight on your own iPhone and buy Plus once. TestFlight purchases are free.

## Submit
12. On the 1.0 page, paste the description, keywords, promotional text and addresses. Upload the iPhone pictures (6.9-inch) and iPad pictures (13-inch). Pick the build.
13. App Review Information: sign-in required, No. Add your name, phone and email, and paste the review notes.
14. Choose "Manually release this version", so that you pick the day.
15. Add both the app version and Mapelago Plus to the same submission. A first purchase has to go in with an app version. Then press Submit for Review.
16. Optional: Featuring, Nominations, with the text in `LISTING.md`. Apple asks for at least two weeks before the release day.
