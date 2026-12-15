# Video analysis: licences and footage rights (D3)

Written from what is in this repository on the day it was checked. It is a register, not legal advice. Items marked **ACTION** need a person.

## Code and models in the worker (`analysis-worker/requirements.txt`)

| Part | Licence | Commercial use |
|---|---|---|
| RF-DETR detector code | Apache-2.0 | Yes |
| `supervision`, `roboflow/sports` | MIT | Yes |
| `trackers` (ByteTrack) | Apache-2.0 | Yes |
| `transformers` (SigLIP team split) | Apache-2.0 | Yes. **ACTION:** check the licence of the SigLIP checkpoint that is downloaded, separately from the code |
| `floodlight` | MIT | Yes |
| torch, torchvision, opencv, scikit-learn, umap-learn | BSD / Apache-2.0 | Yes |
| Excluded on purpose | Ultralytics YOLO and BoxMOT (AGPL), sn-gamestate and PnLCalib (GPL) | Not used |

## The detector's training data

The current checkpoint is an RF-DETR medium trained on the Roboflow Universe dataset **football-players-detection-3zvbc**, licence **CC BY 4.0**.
- CC BY 4.0 allows commercial use **if the author is credited** and changes are indicated. The analysis page now carries that credit line.
- **ACTION:** a CC BY licence covers the annotations the author chose to license. It cannot grant rights the author did not hold in the *images* (broadcast footage is often someone else's). Ask the dataset owner (or Roboflow) to confirm the source images are theirs to license, and record the answer here. Until then the weights are fine for the club's own use and a pilot, and a commercial launch should wait on that answer.
- The weights file is not in the repository. Record where it is stored and which dataset version trained it before any release.

## Footage the clubs upload

- Every upload now needs a tick-box: "I have the right to film and analyse this match". The time is stored on the job (`rights_confirmed_at`), so there is a record of who said so and when.
- The platform does not check the claim. Venue, league and opposing-club rules differ per country. **ACTION:** a short written template for clubs ("get permission from the venue and the league; get a guardian's consent for under-18s") should be reviewed by someone who knows the local rules.
- Players: the claim page shows the data-use statement and records `data_terms_at`. Under-18s are never public without the guardian-consent flag.

## Third-party data not used

SportsMOT, SoccerNet and similar research datasets were **not** used for training or shipped. Their terms are for research and need a separate licence before commercial use.
