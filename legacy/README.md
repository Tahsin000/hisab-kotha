# My Daily Hisab — Version 3

বাংলা/ইংরেজি ভয়েস-ভিত্তিক হিসাবের PWA prototype।

- Transaction types: খরচ, Due, Due পরিশোধ, ধার নেওয়া, ধার পরিশোধ, ধার দেওয়া, পাওনা আদায়, আয়/টাকা জমা।
- Payment accounts: Cash, bKash, Bank, Due।
- Cash/bKash/Bank opening balance set করা যায়; এরপর লেনদেন অনুযায়ী running balance হিসাব হয়।
- প্রতিটি লেনদেনে ব্যক্তি/দোকানের নাম যোগ করা যায়; ব্যক্তিভিত্তিক পাওনা/দেনা দেখা যায়।
- Voice input, manual entry, edit/delete, CSV export।

## Android install
এটি PWA, signed APK নয়। HTTPS static hosting-এ প্রকাশ করে Android Chrome-এ খুলুন, তারপর Chrome menu > Install app / Add to Home screen। Voice recognition browser/device/internet নির্ভর। ডেটা এই ডিভাইসের browser-এ থাকে; CSV backup নিন।

**Balance logic:** খরচ/ধার পরিশোধ/ধার দেওয়া/Due পরিশোধ নির্বাচিত Cash/bKash/Bank থেকে কমে; ধার নেওয়া/পাওনা আদায়/আয়-জমা বাড়ে; Due purchase তাৎক্ষণিক account balance কমায় না। ব্যক্তির নাম না দিলে party-wise ledger-এ আসবে না।
