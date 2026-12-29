# Atlas prompts, checked for tricks (0.15.90, 24 December 2026)

Matthew's rule for the steeper week: rotate what "depth" means, keep a floor of 0, recheck the rankings, **no trick prompts**.
A trick prompt is one where a player who knows the world gives a good answer and loses points on a technicality. This file
says how the prompts were checked, what changed from No. 52 (`STEEP` in site.js) and where each reason comes from. Days
before No. 52 are untouched.

## How it was checked
- All 329 prompts and their answer lists were compared with outside data: borders and landlocked countries, phone codes and
  the side people drive on (the world-countries data set), alternative country and capital names (GeoNames, Unicode CLDR), and
  land areas with and without inland water (CIA World Factbook, citypopulation.de, Destatis).
- Result: borders, landlocked lists, phone codes and driving side were right, except that Tuvalu had no entry at all.
- 40 or so answers a player might reasonably give were then typed into the game in a browser, one by one. The ones worth
  keeping are tests (tests/run.js, W13 and W13c).

## What changed, from No. 52
1. **A close call costs nothing.** If an answer turns on a technicality, a dispute, the edge of a continent, an old name or a
   near tie, the game says why in one sentence, clears the box and asks again. No points are lost and the prompt is not used
   up. The same rule works at the Daily Voyage's naming stop. The sentences are in site.js (`ALMOST`, `EDGE`, `DRY`,
   `MXS.nearly`), so both games always say the same thing.
2. **Second names and capitals in use today count**, and are shown the way the player typed them: Côte d'Ivoire, Congo,
   Burma, East Timor; Mbabane, La Paz, Cape Town, Bloemfontein, Sri Jayawardenepura Kotte, Ciudad de la Paz, Tarawa.
   Historic names (Persia, Zaire, Siam) still don't count.
3. **Answer lists corrected:** Burundi added to English, Eritrea removed from it, DR Congo removed from Swahili; Tuvalu added
   to "drives on the left" and to phone codes starting with +6; Zimbabwe and Liberia added to the US dollar; Kosovo is no
   longer an answer to a size prompt it nearly ties (it is asked again instead).
4. **The day's mix:** "borders China" counts as a border prompt like the others, so no day of the first two years but two
   (Nos. 475 and 476) has more than four prompts of one kind. 0.15.89 dealt six border prompts on Thursday No. 48.

## The reasons shown, and their sources
| Prompt | Country | Why it is asked again | Source |
|---|---|---|---|
| Exactly one land neighbour | Canada, Denmark | they share Hans Island since 2022 | review/facts-to-check.md, item 7 |
| | Morocco | meets Spain at Ceuta and Melilla | already on the site |
| French official | Mauritius | the constitution makes English the assembly's language | [constitution, art. 49](https://www.constituteproject.org/constitution/Mauritius_2016.html) |
| | Lebanon | Arabic only | Matthew's table (review/data-changes.md) |
| | Algeria | Arabic and Tamazight | [constitution](https://constituteproject.org/constitution/Algeria_2016?lang=en) |
| | Morocco | Arabic and Amazigh | [Carnegie, 2011 constitution](https://carnegieendowment.org/sada/2011/07/morocco-reforming-the-constitution-fragmenting-identities) |
| | Tunisia | Arabic only | [Languages of Tunisia](https://en.wikipedia.org/wiki/Languages_of_Tunisia) |
| | Italy | official in the Aosta Valley only | [Eurac Research](https://eurac.edu/en/blogs/eureka/languages-in-aosta-valley-an-initial-less-conventional-picture-from-the-inside) |
| English official | Eritrea | no official language is named | [constitution](https://www.constituteproject.org/constitution/Eritrea_1997?lang=en) |
| | Sudan | sources differ | [Languages of Sudan](https://en.wikipedia.org/wiki/Languages_of_Sudan) |
| | Madagascar | official 2007 to 2010 | [Languages of Madagascar](https://en.wikipedia.org/wiki/Languages_of_Madagascar), [2010 constitution](https://www.constituteproject.org/constitution/Madagascar_2010.html) |
| | Malaysia | Malay | [government of Malaysia](https://www.malaysia.gov.my/en/government/learn-about-malaysia/official-language) |
| | Brunei | Malay | [Languages of Brunei](https://en.wikipedia.org/wiki/Languages_of_Brunei) |
| | Sri Lanka | English is the link language | [constitution, Université Laval](https://axl.cefan.ulaval.ca/asie/srilanka-cst-2022.htm) |
| | Burundi (now accepted) | official by the law of 2014 | [Iwacu](https://www.iwacu-burundi.org/englishnews/?p=1683), [Languages of Burundi](https://en.wikipedia.org/wiki/Languages_of_Burundi) |
| Arabic official | Israel | special status since 2018 | Matthew's table |
| Swahili official | DR Congo | a national language; French is official | [constitution, art. 1](https://www.constituteproject.org/constitution/Democratic_Republic_of_the_Congo_2011.html) |
| Russian official | Tajikistan | Tajik | Matthew's table |
| German official | Namibia | recognised, not official | [constitution, art. 3](https://www.constituteproject.org/constitution/Namibia_2014.html), [Languages of Namibia](https://en.wikipedia.org/wiki/Languages_of_Namibia) |
| | Italy | official in South Tyrol only | [Minority Rights Group](https://minorityrights.org/communities/south-tyrolese-german-speakers/) |
| Italian official | Slovenia, Croatia | a few coastal towns; parts of Istria | [Slovenia](https://en.wikipedia.org/wiki/Italian_language_in_Slovenia), [Croatia](https://en.wikipedia.org/wiki/Italian_language_in_Croatia) |
| Spanish official | Belize | English | Matthew's table |
| Uses the US dollar | Cambodia | the riel; dollars are common | [IMF working paper](https://www.imf.org/en/Publications/WP/Issues/2016/12/31/Dollarization-in-Cambodia-Causes-and-Policy-Implications-24690) |
| | Bahamas | the Bahamian dollar | [US Department of Commerce](https://www.trade.gov/country-commercial-guides/bahamas-trade-financing) |
| | Lebanon | the pound | [PBS](https://www.pbs.org/newshour/world/lebanon-leans-on-u-s-dollar-as-economy-tanks) |
| | Somalia | the shilling | [K4D report](https://assets.publishing.service.gov.uk/media/5ba37c88e5274a55166dfccb/K4D_HDR_Responding_to_central_bank_collapse.pdf) |
| | Zimbabwe (now accepted) | legal tender beside the ZiG | [Al Jazeera](https://aljazeera.com/economy/2026/10/16/can-zimbabwes-zig-win-trust-and-replace-the-us-dollar), [allAfrica](https://allafrica.com/stories/202610290134.html) |
| | Liberia (now accepted) | legal tender beside the Liberian dollar | [Central Bank of Liberia](https://cbl.org.lr/node/3901), [US Department of Commerce](https://www.trade.gov/country-commercial-guides/liberia-trade-financing) |
| A continent | Georgia, Armenia, Azerbaijan, Kazakhstan; Cyprus, Egypt; Timor-Leste, Indonesia | lie on the edge of two; the game says which one it uses | the site's own continents |
| Covers more or less land than | any pair within 5% | almost the same size | [CIA World Factbook](https://www.cia.gov/the-world-factbook/field/area/country-comparison) |
| | Bahamas, Gambia, Guinea-Bissau, Jamaica, Lebanon | the order changes when inland water is left out | [land only](https://www.citypopulation.de/en/world/bymap/LandArea.html), [Guinea-Bissau 28,120 km²](https://www.destatis.de/EN/Themes/Countries-Regions/International-Statistics/Data-Topic/Tables/BasicData_Area.html) |

Weakest sources: Morocco's rests on one article, and the rows marked Matthew's table were taken as given.

## Matthew's earlier decisions, kept as they are (review/data-changes.md)
French stays accepted for Mali, Burkina Faso and Niger; Sudan is Arabic only; Eritrea is not asked; Lebanon Arabic only;
Israel Hebrew only; Rwanda's Swahili counts; every listed split capital is accepted. Equatorial Guinea's capital is shown as
Malabo everywhere, except when a player types "Ciudad de la Paz" for a capital starting with C, where that name is shown.

## Depth
Three days, three measures, in turn: largest city, area, coastline. The shallowest right answer scores 0 and says so ("fits,
but it's the shallowest answer") instead of "doesn't fit", which live still says on Saturdays. A right answer that is the
shallowest is therefore never called wrong.
