# Image credits

Photos are served from `frontend/public`. The Pexels photos are used under the [Pexels License](https://www.pexels.com/license/): free commercial use and modification, no attribution required. Do not suggest that anyone pictured endorses Kavach Fitness.

| File | Used on | Photographer | Original |
|---|---|---|---|
| `images/auth-member.webp` | Member sign in | Ali Alcántara | [14591532](https://www.pexels.com/photo/woman-lifting-weights-at-gym-14591532/) |
| `images/auth-trainer.webp` | Trainer sign in | Vitaly Gariev | [39219660](https://www.pexels.com/photo/personal-trainer-consulting-with-client-at-gym-39219660/) |
| `images/auth-owner.webp` | Gym owner sign in, List your gym | Max Vakhtbovych | [7031705](https://www.pexels.com/photo/interior-of-modern-fitness-club-with-various-machines-and-equipment-7031705/) |
| `images/auth-admin.webp` | Platform admin sign in | Cristian Camilo Estrada | [36451464](https://www.pexels.com/photo/dynamic-workout-session-at-indoor-gym-36451464/) |
| `gym/1.webp` | Trainer sign up, gyms without a photo | Sharath G. | [32543165](https://www.pexels.com/photo/close-up-of-dumbbells-in-a-modern-gym-32543165/) |
| `gym/2.webp` | Member sign up, membership plans | Victor Freitas | [841130](https://www.pexels.com/photo/person-holding-barbell-841130/) |

The dashboard banner changes every day (`dailyPhoto` in `frontend/src/utils/samplePhoto.ts`). Its extra photos in `images/` are from Pexels too:

`day-run` 13211514, `day-watch` 4426519 (Ketut Subiyanto), `day-track` 8454947, `day-bench` 16492018, `day-studio` 7031717 (Max Vakhtbovych, also on the maintenance notice), `day-reception` 3757941 (Andrea Piacquadio).

The pictures in `samples/` stand in for products, equipment and classes until a gym adds its own photo. All are from Pexels; the number is the photo's id (`https://www.pexels.com/photo/<id>/`):

`supplement` 13779103, `bar` 14513406, `shaker` 16513595, `bottle` 8611350, `gloves` 7991941, `dumbbells` 32543165, `plates` 27810162, `treadmill` 12250460, `bench` 40371837, `cable` 40371833, `rope` 4164762, `balls` 6389513, `yoga` 8436583, `dance` 39205165, `cycling` 11870826, `hiit` 9958670, `aerobics` 7894538.

To replace one, save a new file under the same name in `frontend/public/samples` and `mobile/assets/samples`. Which picture an item gets is decided by words in its name, in `frontend/src/utils/samplePhoto.ts` and `mobile/src/lib/samplePhoto.ts` (keep the two alike).

The phone app ships copies of three of these in `mobile/assets/photos`: `member.webp` (`auth-member`), `trainer.webp` (`auth-trainer`) and `gym.webp` (`auth-owner`).

`gym/hero.webp`, `images/about-team.webp` and `images/auth-atmosphere.webp` were added with the site design and have no recorded source. Confirm where they came from before using them in advertising.
