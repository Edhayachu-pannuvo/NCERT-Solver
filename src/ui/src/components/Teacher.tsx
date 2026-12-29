import React from 'react';
import { TeacherCharacter, TeacherPose } from '../types/ncert';

interface TeacherProps {
  character?: TeacherCharacter;
  pose?: TeacherPose;
  size?: number;
  talking?: boolean;
  className?: string;
}

export const Teacher: React.FC<TeacherProps> = ({
  character = 'boy',
  pose = 'wave',
  size = 120,
  talking = false,
  className = '',
}) => {
  const girl = character === 'girl';
  const boy = !girl;
  const head = pose === 'head';
  const w = size;
  const h = head ? size : Math.round(size * 1.25);
  const vb = head ? '16 10 88 88' : '0 0 120 150';
  const leftDown = !head && (pose === 'idle' || pose === 'wave');
  const rightDown = !head && (pose === 'idle' || pose === 'point');

  const label = head
    ? 'Your teacher'
    : `Your teacher, ${
        pose === 'point'
          ? 'pointing at the page'
          : pose === 'cheer'
          ? 'cheering'
          : pose === 'wave'
          ? 'waving'
          : 'standing'
      }`;

  return (
    <div style={{ width: w, height: h, display: 'flex', flexShrink: 0 }} className={className}>
      <svg width={w} height={h} viewBox={vb} role="img" aria-label={label}>
        {head && <circle cx="60" cy="54" r="44" fill="#F6E3E3" />}
        <g stroke="#15131A" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0;0 -1.5;0 0"
            dur="3.2s"
            repeatCount="indefinite"
          />

          {!head && (
            <g>
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                {pose === 'point' && (
                  <g>
                    <path d="M40 104 L24 112" stroke="#15131A" strokeWidth="11.5" />
                    <path d="M40 104 L24 112" stroke="#24232D" strokeWidth="8.5" />
                    <g>
                      <animateTransform
                        attributeName="transform"
                        type="rotate"
                        values="0 24 112;-6 24 112;0 24 112"
                        dur="1.6s"
                        repeatCount="indefinite"
                      />
                      <path d="M24 112 L20 94" stroke="#15131A" strokeWidth="11.5" />
                      <path d="M24 112 L20 94" stroke="#24232D" strokeWidth="8.5" />
                      <path d="M18.8 89.2 L16.6 79.6" stroke="#15131A" strokeWidth="4.4" />
                      <path d="M18.8 89.2 L16.6 79.6" stroke="#F6D2B5" strokeWidth="2.4" />
                      <ellipse cx="19.6" cy="89.8" rx="4.9" ry="4.6" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.5" />
                      <path d="M17.4 88.6 L21.8 88.6" stroke="#E3AE8C" strokeWidth="0.9" />
                    </g>
                  </g>
                )}

                {pose === 'wave' && (
                  <g>
                    <path d="M80 104 L96 111" stroke="#15131A" strokeWidth="11.5" />
                    <path d="M80 104 L96 111" stroke="#24232D" strokeWidth="8.5" />
                    <g>
                      <animateTransform
                        attributeName="transform"
                        type="rotate"
                        values="-12 96 111;12 96 111;-12 96 111"
                        dur="1s"
                        repeatCount="indefinite"
                      />
                      <path d="M96 111 L98 92" stroke="#15131A" strokeWidth="11.5" />
                      <path d="M96 111 L98 92" stroke="#24232D" strokeWidth="8.5" />
                      <ellipse cx="93.6" cy="87.6" rx="2" ry="3.2" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.3" transform="rotate(-35 93.6 87.6)" />
                      <ellipse cx="98.4" cy="85.8" rx="4.9" ry="5.7" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.5" />
                      <path d="M96.6 83 L96.6 81 M98.4 82.4 L98.4 80.4 M100.2 83 L100.2 81" stroke="#E3AE8C" strokeWidth="0.9" />
                    </g>
                  </g>
                )}

                {pose === 'cheer' && (
                  <g>
                    <animateTransform
                      attributeName="transform"
                      type="translate"
                      values="0 0;0 -2.5;0 0"
                      dur="0.7s"
                      repeatCount="indefinite"
                    />
                    <path d="M40 104 L25 96 L22 78" stroke="#15131A" strokeWidth="11.5" />
                    <path d="M40 104 L25 96 L22 78" stroke="#24232D" strokeWidth="8.5" />
                    <path d="M80 104 L95 96 L98 78" stroke="#15131A" strokeWidth="11.5" />
                    <path d="M80 104 L95 96 L98 78" stroke="#24232D" strokeWidth="8.5" />
                    <ellipse cx="26.2" cy="74.6" rx="2" ry="3.2" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.3" transform="rotate(35 26.2 74.6)" />
                    <ellipse cx="21.6" cy="72.8" rx="4.9" ry="5.6" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.5" />
                    <ellipse cx="93.8" cy="74.6" rx="2" ry="3.2" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.3" transform="rotate(-35 93.8 74.6)" />
                    <ellipse cx="98.4" cy="72.8" rx="4.9" ry="5.6" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.5" />
                    <path d="M19.8 70 L19.8 68 M21.6 69.4 L21.6 67.4 M23.4 70 L23.4 68 M96.6 70 L96.6 68 M98.4 69.4 L98.4 67.4 M100.2 70 L100.2 68" stroke="#E3AE8C" strokeWidth="0.9" />
                  </g>
                )}
              </g>

              <path d="M53 72 L53 92 L67 92 L67 72 Z" fill="#F6D2B5" />
              <path d="M53 77 C57 82 63 82 67 77 L67 84 C63 87 57 87 53 84 Z" fill="#E3AE8C" stroke="none" />

              {boy && (
                <g>
                  <path d="M53 90L43.2 94C38.4 96 36.4 100 36.4 108L37.8 150L82.2 150L83.6 108C83.6 100 81.6 96 76.8 94L67 90Z" fill="#24232D" />
                  <path d="M76.8 94C81.6 96 83.6 100 83.6 108L82.2 150L77.5 150L78.5 110C78.5 102 77.8 97 76.8 94Z" fill="#17161E" stroke="none" />
                  <path d="M50 92L60 122L70 92L67 89L53 89Z" fill="#B3202A" />
                  <path d="M60 122L56 112L64 112Z" fill="#8E1820" stroke="none" />
                  <path d="M50 92L53 88.5L58.5 100L51.5 101Z" fill="#C8303A" />
                  <path d="M70 92L67 88.5L61.5 100L68.5 101Z" fill="#C8303A" />
                  <path d="M45.9 96L50 93L60 123L53 129L48.6 113L43.9 109L46.6 103Z" fill="#33323E" />
                  <path d="M74.1 96L70 93L60 123L67 129L71.4 113L76.1 109L73.4 103Z" fill="#33323E" />
                  <path d="M48 110L49 106.6L50.2 110L49 109Z" fill="#E3A72F" strokeWidth="0.8" />
                  <circle cx="60" cy="139" r="1.9" fill="#E3A72F" strokeWidth="0.8" />
                </g>
              )}

              {girl && (
                <g>
                  <path d="M53 90L43.2 94C38.4 96 36.4 100 36.4 108L37.8 150L82.2 150L83.6 108C83.6 100 81.6 96 76.8 94L67 90Z" fill="#B3202A" />
                  <path d="M52 91.5C55 97 65 97 68 91.5" fill="none" stroke="#E3A72F" strokeWidth="2.4" />
                  <path d="M60 97L60 134" fill="none" stroke="#E3A72F" strokeWidth="2" />
                  <circle cx="60" cy="106" r="1.4" fill="#E3A72F" stroke="none" />
                  <circle cx="60" cy="116" r="1.4" fill="#E3A72F" stroke="none" />
                  <circle cx="60" cy="126" r="1.4" fill="#E3A72F" stroke="none" />
                  <path d="M43.2 94C38.4 96 36.4 100 36.4 108L37.8 150L46.6 150L49.3 122L47.3 95.5Z" fill="#24232D" />
                  <path d="M76.8 94C81.6 96 83.6 100 83.6 108L82.2 150L73.4 150L70.7 122L72.7 95.5Z" fill="#24232D" />
                  <path d="M76.8 94C81.6 96 83.6 100 83.6 108L82.2 150L77.5 150L78.5 110C78.5 102 77.8 97 76.8 94Z" fill="#17161E" stroke="none" />
                  <path d="M46.6 150L49.3 122L47.6 97" fill="none" stroke="#E3A72F" strokeWidth="1.4" />
                  <path d="M73.4 150L70.7 122L72.4 97" fill="none" stroke="#E3A72F" strokeWidth="1.4" />
                </g>
              )}

              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                {leftDown && (
                  <g>
                    <path d="M40 104 L35 122 L36 136" stroke="#15131A" strokeWidth="11.5" />
                    <path d="M40 104 L35 122 L36 136" stroke="#24232D" strokeWidth="8.5" />
                    <ellipse cx="39.2" cy="139.6" rx="1.9" ry="3" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.3" transform="rotate(-20 39.2 139.6)" />
                    <ellipse cx="36.2" cy="141" rx="4.6" ry="5" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.5" />
                  </g>
                )}
                {rightDown && (
                  <g>
                    <path d="M80 104 L85 122 L84 136" stroke="#15131A" strokeWidth="11.5" />
                    <path d="M80 104 L85 122 L84 136" stroke="#24232D" strokeWidth="8.5" />
                    <ellipse cx="80.8" cy="139.6" rx="1.9" ry="3" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.3" transform="rotate(20 80.8 139.6)" />
                    <ellipse cx="83.8" cy="141" rx="4.6" ry="5" fill="#F6D2B5" stroke="#15131A" strokeWidth="1.5" />
                  </g>
                )}
              </g>
            </g>
          )}

          {boy && <path d="M36 56 C33 38 40 22 58 19 C76 16 88 30 85 54 L82 62 L80 46 L40 46 L38 62 Z" fill="#1B1A22" />}
          {girl && <path d="M37 58 C34 36 44 22 60 21 C76 21 86 34 83 58 L81 74 L80 48 L40 48 L39 74 Z" fill="#1B1A22" />}

          <ellipse cx="39.5" cy="57" rx="3" ry="5" fill="#F6D2B5" />
          <ellipse cx="80.5" cy="57" rx="3" ry="5" fill="#F6D2B5" />
          <path d="M40 46 C40 33 49 26 60 26 C71 26 80 33 80 46 L80 56 C80 66 73 76 64 80 C61.5 81.2 58.5 81.2 56 80 C47 76 40 66 40 56 Z" fill="#F6D2B5" />
          <path d="M61 61 L59.6 65.2 L61.4 65.5" fill="none" stroke="#C98E6E" strokeWidth="1" />

          {boy && (
            <g>
              <path d="M37 52 L36 38 C38 28 46 21 57 20 L54 13 L62 18.5 L68 11 L70 20 C79 22 86 30 85 42 L84 53 L79 42 L76 50 L72 38 L66 47 L64 36 L57 46 L56 35 L48 44 L49 34 L42 47 Z" fill="#1B1A22" />
              <path d="M50 26 C56 23 64 23 70 26 C64 25 56 25.6 50 28.4 Z" fill="#454A6B" stroke="none" />
              <path d="M38 50 L40 63 L42.5 52 Z" fill="#1B1A22" />
              <path d="M83 50 L80.5 63 L78 52 Z" fill="#1B1A22" />
              <path d="M44 47.5 L55 49.6" fill="none" strokeWidth="2.8" />
              <path d="M76 47.5 L65 49.6" fill="none" strokeWidth="2.8" />
              <path d="M44.5 55 Q50 51.4 55.8 54 Q55 60 50.2 60.4 Q45.4 60 44.5 55 Z" fill="#FFFFFF" strokeWidth="0.8" />
              <path d="M75.5 55 Q70 51.4 64.2 54 Q65 60 69.8 60.4 Q74.6 60 75.5 55 Z" fill="#FFFFFF" strokeWidth="0.8" />
              <ellipse cx="50.6" cy="56.8" rx="3.1" ry="3.6" fill="#3B2416" stroke="none" />
              <ellipse cx="69.4" cy="56.8" rx="3.1" ry="3.6" fill="#3B2416" stroke="none" />
              <ellipse cx="50.6" cy="57.2" rx="1.4" ry="1.9" fill="#0E0A08" stroke="none" />
              <ellipse cx="69.4" cy="57.2" rx="1.4" ry="1.9" fill="#0E0A08" stroke="none" />
              <circle cx="49.5" cy="55.5" r="1.1" fill="#FFFFFF" stroke="none" />
              <circle cx="68.3" cy="55.5" r="1.1" fill="#FFFFFF" stroke="none" />
              <path d="M43.6 55 Q50 50 56.8 53.6" fill="none" strokeWidth="2.6" />
              <path d="M76.4 55 Q70 50 63.2 53.6" fill="none" strokeWidth="2.6" />
              {!talking && <path d="M52.5 69 Q60 77 67.5 69 Q60 71.6 52.5 69 Z" fill="#FFFFFF" strokeWidth="1.3" />}
            </g>
          )}

          {girl && (
            <g>
              <path d="M38 54 C36 36 46 23 61 22 C75 22 85 32 84 50 C80 42 75 38 70 36 C66 42 58 46 50 47.5 C54 43 56 39 56 36 C50 40 44 46 38 54 Z" fill="#1B1A22" />
              <path d="M48 28 C54 25 62 24.5 68 26.5 C62 26 55 27 49 30 Z" fill="#454A6B" stroke="none" />
              <path d="M38.5 52 C36 60 37 70 40 77 C42.4 70 42.4 62 42 56 Z" fill="#1B1A22" />
              <path d="M81.5 52 C84 60 83 70 80 77 C77.6 70 77.6 62 78 56 Z" fill="#1B1A22" />
              <rect x="70" y="30.5" width="9" height="2.6" rx="1.3" fill="#E3A72F" strokeWidth="0.8" transform="rotate(-20 74.5 31.8)" />
              <rect x="69" y="34.5" width="9" height="2.6" rx="1.3" fill="#E3A72F" strokeWidth="0.8" transform="rotate(-20 73.5 35.8)" />
              <path d="M45 48.4 Q50 46.6 55 47.8" fill="none" strokeWidth="1.4" />
              <path d="M75 48.4 Q70 46.6 65 47.8" fill="none" strokeWidth="1.4" />
              <ellipse cx="50.5" cy="57" rx="5.3" ry="6.1" fill="#FFFFFF" strokeWidth="0.8" />
              <ellipse cx="69.5" cy="57" rx="5.3" ry="6.1" fill="#FFFFFF" strokeWidth="0.8" />
              <ellipse cx="50.8" cy="57.8" rx="4.1" ry="5.2" fill="#9A5424" stroke="none" />
              <ellipse cx="69.2" cy="57.8" rx="4.1" ry="5.2" fill="#9A5424" stroke="none" />
              <ellipse cx="50.8" cy="55.6" rx="4.1" ry="2.9" fill="#5E2E12" stroke="none" />
              <ellipse cx="69.2" cy="55.6" rx="4.1" ry="2.9" fill="#5E2E12" stroke="none" />
              <ellipse cx="50.8" cy="58.2" rx="1.8" ry="2.4" fill="#1A0D06" stroke="none" />
              <ellipse cx="69.2" cy="58.2" rx="1.8" ry="2.4" fill="#1A0D06" stroke="none" />
              <circle cx="49.2" cy="55.6" r="1.6" fill="#FFFFFF" stroke="none" />
              <circle cx="67.6" cy="55.6" r="1.6" fill="#FFFFFF" stroke="none" />
              <circle cx="52.4" cy="60.4" r="0.7" fill="#FFFFFF" stroke="none" />
              <circle cx="70.8" cy="60.4" r="0.7" fill="#FFFFFF" stroke="none" />
              <path d="M44.4 53.6 Q50.5 49.2 57 52.6" fill="none" strokeWidth="2.4" />
              <path d="M75.6 53.6 Q69.5 49.2 63 52.6" fill="none" strokeWidth="2.4" />
              <path d="M44.6 53.5 L42.4 51.8" fill="none" strokeWidth="1.6" />
              <path d="M75.4 53.5 L77.6 51.8" fill="none" strokeWidth="1.6" />
              <ellipse cx="45" cy="66" rx="4" ry="2" fill="#F29A9A" opacity="0.45" stroke="none" />
              <ellipse cx="75" cy="66" rx="4" ry="2" fill="#F29A9A" opacity="0.45" stroke="none" />
              {!talking && <path d="M56.5 69.5 Q60 73.4 63.5 69.5 Q60 70.8 56.5 69.5 Z" fill="#C2504F" strokeWidth="1" />}
              {!head && (
                <g>
                  <ellipse cx="37" cy="80" rx="6" ry="6.4" fill="#1B1A22" />
                  <ellipse cx="36" cy="90" rx="6" ry="6.4" fill="#1B1A22" />
                  <ellipse cx="37" cy="100" rx="6" ry="6.4" fill="#1B1A22" />
                  <ellipse cx="39" cy="110" rx="5.6" ry="6" fill="#1B1A22" />
                  <ellipse cx="41" cy="119" rx="5" ry="5.4" fill="#1B1A22" />
                  <rect x="38" y="123" width="7" height="3.4" rx="1.4" fill="#E3A72F" strokeWidth="0.8" />
                  <path d="M38 126.4 L41.5 140 L45 126.4 Z" fill="#1B1A22" />
                </g>
              )}
            </g>
          )}

          {talking && (
            <ellipse cx="60" cy="70.6" rx="3" ry="2.4" fill="#7A2626" strokeWidth="1">
              <animate attributeName="ry" values="1;3;1.6;2.8;1" dur="0.9s" repeatCount="indefinite" />
            </ellipse>
          )}
        </g>
      </svg>
    </div>
  );
};
