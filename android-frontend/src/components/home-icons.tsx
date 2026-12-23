import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

// Icon paths copied from the Beranda design board.
const marks = {
  basket: <><Path d="M4 13h24l-3 13H7z" /><Path d="M10 13l5-8M22 13l-5-8M12 18v3M16 18v3M20 18v3" /></>,
  bolt: <><Path d="M18 3L7 18h8l-2 11 12-16h-8z" fill="#FFFFFF" /></>,
  tag: <><Path d="M5 5h11l11 11-11 11L5 16z" /><Circle cx="10" cy="10" r="1.6" /><Path d="M13 20l7-7" /><Circle cx="14" cy="14.500" r="1.3" /><Circle cx="19" cy="19" r="1.3" /></>,
  person: <><Path d="M7 14V5l5 4h6l5-4v9c0 4-3 7-8 7s-8-3-8-7z" /><Path d="M11 14h.01M19 14h.01" strokeWidth="3" /><Path d="M14 17l1 1 1-1" /><Path d="M8 21c-2 2-2 5-2 7h16c0-3 0-5-2-7" /><Path d="M23 18c3 0 4-2 4-5s-4-3-4 0" /></>,
  sakura: <><G fill="#FFFFFF" stroke="none"><Path transform="rotate(0 16 16)" d="M16 14.2C12.5 12 10.8 8 12.6 3.6L16 6.4L19.4 3.6C21.2 8 19.5 12 16 14.2Z" /><Path transform="rotate(72 16 16)" d="M16 14.2C12.5 12 10.8 8 12.6 3.6L16 6.4L19.4 3.6C21.2 8 19.5 12 16 14.2Z" /><Path transform="rotate(144 16 16)" d="M16 14.2C12.5 12 10.8 8 12.6 3.6L16 6.4L19.4 3.6C21.2 8 19.5 12 16 14.2Z" /><Path transform="rotate(216 16 16)" d="M16 14.2C12.5 12 10.8 8 12.6 3.6L16 6.4L19.4 3.6C21.2 8 19.5 12 16 14.2Z" /><Path transform="rotate(288 16 16)" d="M16 14.2C12.5 12 10.8 8 12.6 3.6L16 6.4L19.4 3.6C21.2 8 19.5 12 16 14.2Z" /><Circle cx="16" cy="16" r="1.6" /></G></>,
  more: <><Rect x="4" y="7" width="24" height="18" rx="3" /><Path d="M16 7v18M16 16h12" /><Circle cx="10" cy="16" r="2.6" fill="#FFFFFF" /></>,
};

export type MarkName = keyof typeof marks;

export function Mark({ name, size = 30 }: { name: MarkName; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {marks[name]}
    </Svg>
  );
}

const storeIcons = {
  store: 'M840-519v339q0 24-18 42t-42 18H179q-24 0-42-18t-18-42v-339q-28-24-37-59t2-70l43-135q8-27 28-42t46-15h553q28 0 49 15.5t29 41.5l44 135q11 35 1.5 70T840-519Zm-270-31q29 0 49-19t16-46l-25-165H510v165q0 26 17 45.5t43 19.5Zm-187 0q28 0 47.5-19t19.5-46v-165H350l-25 165q-4 26 14 45.5t44 19.5Zm-182 0q24 0 41.5-16.5T263-607l26-173H189l-46 146q-10 31 8 57.5t50 26.5Zm557 0q32 0 50.5-26t8.5-58l-46-146H671l26 173q3 24 20.5 40.5T758-550ZM179-180h601v-311q1 1-6.5 1H758q-25 0-47.5-10.5T666-533q-16 20-40 31.5T573-490q-30 0-51.5-8.5T480-527q-15 18-38 27.5t-52 9.5q-31 0-55-11t-41-32q-24 21-47 32t-46 11h-13.5q-6.5 0-8.5-1v311Zm601 0H179h601Z',
  delivery: 'M140.5-195.42Q106-229.83 106-279H40v-461q0-24 18-42t42-18h579v167h105l136 181v173h-71q0 49.17-34.38 83.58Q780.24-161 731.12-161t-83.62-34.42Q613-229.83 613-279H342q0 49-34.38 83.5t-83.5 34.5q-49.12 0-83.62-34.42ZM265-238q17-17 17-41t-17-41q-17-17-41-17t-41 17q-17 17-17 41t17 41q17 17 41 17t41-17ZM100-339h22q17-27 43.04-43t58-16q31.96 0 58.46 16.5T325-339h294v-401H100v401Zm672 101q17-17 17-41t-17-41q-17-17-41-17t-41 17q-17 17-17 41t17 41q17 17 41 17t41-17Zm-93-187h186L754-573h-75v148ZM360-529Z',
  pickup: 'M540-420q-50 0-85-35t-35-85q0-50 35-85t85-35q50 0 85 35t35 85q0 50-35 85t-85 35ZM220-280q-24.75 0-42.37-17.63Q160-315.25 160-340v-400q0-24.75 17.63-42.38Q195.25-800 220-800h640q24.75 0 42.38 17.62Q920-764.75 920-740v400q0 24.75-17.62 42.37Q884.75-280 860-280H220Zm100-60h440q0-42 29-71t71-29v-200q-42 0-71-29t-29-71H320q0 42-29 71t-71 29v200q42 0 71 29t29 71Zm480 180H100q-24.75 0-42.37-17.63Q40-195.25 40-220v-460h60v460h700v60ZM220-340v-400 400Z',
};

export function StoreIcon({ name, color }: { name: keyof typeof storeIcons; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 -960 960 960">
      <Path d={storeIcons[name]} fill={color} />
    </Svg>
  );
}
