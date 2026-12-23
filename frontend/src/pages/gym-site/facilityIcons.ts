import {
  Accessibility, Bath, Bike, Car, CircleCheck, Coffee, Dumbbell, Droplets, Flame, HeartPulse, Lock, Music, PersonStanding,
  Snowflake, UserCheck, Waves, Wifi, type LucideIcon,
} from 'lucide-react';

const ICONS: [RegExp, LucideIcon][] = [
  [/cardio|treadmill/i, HeartPulse],
  [/weight|strength|dumbbell/i, Dumbbell],
  [/crossfit|functional|hiit/i, Flame],
  [/personal|trainer|coach/i, UserCheck],
  [/yoga|pilates|stretch/i, PersonStanding],
  [/zumba|dance|aerobic|music/i, Music],
  [/spin|cycl/i, Bike],
  [/locker/i, Lock],
  [/shower|changing/i, Bath],
  [/steam|sauna|spa/i, Droplets],
  [/pool|swim/i, Waves],
  [/nutrition|cafe|juice|bar/i, Coffee],
  [/parking/i, Car],
  [/wi-?fi/i, Wifi],
  [/air|\bac\b/i, Snowflake],
  [/wheelchair|accessib/i, Accessibility],
];

export const facilityIcon = (name: string) => ICONS.find(([match]) => match.test(name))?.[1] ?? CircleCheck;
