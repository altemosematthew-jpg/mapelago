# Atlas: how rare is a pick? (0.15.91, from Item W: "Fathoms rarity as a fixed estimate (fine)")

After a right answer, Atlas now adds one sentence to the card: "A rare pick, by our estimate." The words are **common**, **less
common** and **rare**. It changes no score, no streak and no share text, and a wrong answer or a pass says nothing.

**Nobody's picks are counted.** The site has no server for that, and the page says so. The word comes from two things:

1. How well known the country is, in three steps. The lists are below: they are our judgement, so please look them over. (Atlas has
   used the same lists since 0.15.89 to put easier prompts early in the week.)
2. What else fits the same prompt. Where only a few little-known countries fit, each is less common, not rare.

In numbers: a country weighs 36, 9 or 1 by its step, and its share of the prompt is its weight divided by all the answers' weights.
Step 1 is always common. Step 2 is less common, or common with a quarter of the prompt or more. Step 3 is rare, or less common with 8% or more.

Over 60 days (Nos. 52 to 111, 420 prompts) the answers split into 29.7% common, 37.6% less common and 32.7% rare.

| Prompt | Common | Less common | Rare |
|---|---|---|---|
| Name a country in Africa. | Egypt, Nigeria, South Africa, Ethiopia, Kenya, Morocco | Democratic Republic of the Congo, Angola, Tanzania, Sudan, Ivory Coast, Cameroon and 14 more | Burkina Faso, Mali, Republic of the Congo, Guinea, Togo, Liberia and 22 more |
| Name a country that borders South Africa. | none | Mozambique, Zimbabwe, Namibia, Botswana | Lesotho, Eswatini |
| Name a capital city in Asia that starts with T. | Tokyo, Tehran | Tashkent, Tbilisi | Thimphu |
| Name a country in Europe that covers less land than Moldova. | Belgium | Albania, North Macedonia, Slovenia, Malta, Monaco, Vatican City and 3 more | Liechtenstein, San Marino, Kosovo, Andorra |

## The three steps

To move a country, change `MxK1` or `MxK2` in fathoms.html. That also changes the order of prompts from No. 52 on, so do it at least
two days ahead and update tests/golden.json.

- **Step 1, best known (56):** Afghanistan, Argentina, Australia, Austria, Belgium, Brazil, Canada, Chile, China, Colombia, Cuba, Denmark, Egypt, Ethiopia, Finland, France, Germany, Greece, Iceland, India, Indonesia, Iran, Iraq, Ireland, Israel, Italy, Jamaica, Japan, Kenya, Mexico, Morocco, Netherlands, New Zealand, Nigeria, North Korea, Norway, Pakistan, Peru, Philippines, Poland, Portugal, Russia, Saudi Arabia, Singapore, South Africa, South Korea, Spain, Sweden, Switzerland, Türkiye, Thailand, Ukraine, United Arab Emirates, United Kingdom, United States, Vietnam.
- **Step 2, known (78):** Albania, Algeria, Angola, Armenia, Azerbaijan, Bahamas, Bangladesh, Belarus, Bolivia, Bosnia and Herzegovina, Botswana, Bulgaria, Cambodia, Cameroon, Costa Rica, Croatia, Cyprus, Czechia, Democratic Republic of the Congo, Dominican Republic, Ecuador, El Salvador, Estonia, Fiji, Georgia, Ghana, Guatemala, Haiti, Honduras, Hungary, Ivory Coast, Jordan, Kazakhstan, Kuwait, Laos, Latvia, Lebanon, Libya, Lithuania, Luxembourg, Madagascar, Malaysia, Malta, Monaco, Mongolia, Montenegro, Mozambique, Myanmar, Namibia, Nepal, Nicaragua, North Macedonia, Oman, Panama, Papua New Guinea, Paraguay, Qatar, Romania, Rwanda, Senegal, Serbia, Slovakia, Slovenia, Somalia, Sri Lanka, Sudan, Syria, Tanzania, Trinidad and Tobago, Tunisia, Uganda, Uruguay, Uzbekistan, Vatican City, Venezuela, Yemen, Zambia, Zimbabwe.
- **Step 3, the rest (61):** Andorra, Antigua and Barbuda, Bahrain, Barbados, Belize, Benin, Bhutan, Brunei, Burkina Faso, Burundi, Cabo Verde, Central African Republic, Chad, Comoros, Djibouti, Dominica, East Timor, Equatorial Guinea, Eritrea, Eswatini, Gabon, Gambia, Grenada, Guinea, Guinea-Bissau, Guyana, Kiribati, Kosovo, Kyrgyzstan, Lesotho, Liberia, Liechtenstein, Malawi, Maldives, Mali, Marshall Islands, Mauritania, Mauritius, Micronesia, Moldova, Nauru, Niger, Palau, Republic of the Congo, Saint Kitts and Nevis, Saint Lucia, Saint Vincent and the Grenadines, Samoa, San Marino, Sao Tome and Principe, Seychelles, Sierra Leone, Solomon Islands, South Sudan, Suriname, Tajikistan, Togo, Tonga, Turkmenistan, Tuvalu, Vanuatu.
