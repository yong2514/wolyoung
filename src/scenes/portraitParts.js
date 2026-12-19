import { fill, line, oval, lin, rad, inside, glow } from '../systems/paint.js';
import { soft, softLine, cloth, mix } from '../systems/brush.js';

// 초상 200×240의 공통 부분: 왼쪽을 비스듬히 보는 얼굴·눈·입·목·겹옷. 빛은 왼쪽 위, 오른쪽 가장자리는 푸른 달빛
export const FACE = 'M66 70 C66 46 84 34 106 35 C130 36 142 54 141 82 C140 100 136 114 128 124 C116 138 104 147 94 149 C86 149 80 143 76 134 C72 126 69 119 68 111 C64 108 64 103 66 99 C65 92 65 82 66 70 Z';

/** 목과 겹쳐 입은 옷. L: { robe, coat, trim, inner, skin, wide(어깨 넓이) } */
export function bust(c, L) {
  const w = L.wide ?? 0;
  const [sl, sm, sd] = L.skin;
  // 겉옷: 어깨에서 흘러내림
  const coat = `M${8 - w} 244 C${10 - w} 214 ${22 - w} 192 48 182 C64 176 78 172 84 162 L126 158 C136 172 152 176 ${168 + w} 184 C${186 + w} 194 ${194 + w} 218 ${196 + w} 244 Z`;
  cloth(c, coat, L.coat, [30, 170, 180, 244], ['M60 186 C50 204 44 224 42 244', 'M40 196 C32 210 26 226 24 244', 'M146 184 C156 200 162 220 164 244', 'M168 194 C176 208 180 226 180 244', 'M132 190 C138 208 142 226 142 244'], 8);
  // 목
  const neck = 'M88 130 C90 150 88 160 78 168 L98 214 L134 164 C124 158 122 142 126 112 Z';
  fill(c, neck, lin(c, 84, 150, 130, 160, [sl, sm, sd]));
  inside(c, neck, () => {
    soft(c, 'M80 120 L130 108 L130 150 C118 146 106 156 94 160 L84 156 Z', mix(sd, '#7a3a4a', 0.45), 5); // 턱 그림자
    softLine(c, 'M112 160 C110 172 106 184 102 196', sd, 3, 2);
    softLine(c, 'M84 172 C90 174 94 176 96 180 M124 168 C116 172 110 174 106 180', sd, 2.4, 1.6); // 쇄골
  });
  // 겹깃: 안쪽부터 차례로. 깃마다 두께 그늘
  const band = (d, color, width, edge) => {
    c.lineCap = 'butt'; // 깃 끝은 납작하게
    softLine(c, d, 'rgba(20,10,50,.55)', width + 1.6, 2);
    line(c, d, color, width);
    c.save(); c.translate(-width * 0.46, 0); line(c, d, edge, 0.8); c.restore();
    c.lineCap = 'round';
  };
  const [rl, rm, rd] = L.robe;
  band('M84 154 C86 182 96 200 110 222', lin(c, 80, 164, 110, 222, [L.inner, rm]), 8, '#ffffff');
  band('M78 157 C77 190 90 212 106 236', lin(c, 70, 168, 106, 236, [rl, rm, rd]), 11, rl);
  band('M127 146 C127 184 110 214 84 246', lin(c, 130, 158, 84, 246, [L.inner, rm]), 8, '#ffffff');
  band('M134 149 C136 192 118 222 94 252', lin(c, 139, 162, 94, 252, [rl, rm, rd]), 12, rl);
  band('M71 160 C66 198 78 222 92 248', lin(c, 60, 173, 92, 248, [L.coat[0], L.coat[1]]), 9, L.trim);
  band('M142 152 C148 200 130 230 112 256', lin(c, 149, 168, 112, 256, [L.coat[0], L.coat[1], L.coat[2]]), 11, L.trim);
  for (const d of ['M66 171 C71 195 83 219 97 245', 'M144 165 C141.6 196 124.6 226 103 254']) { // 금빛 수
    line(c, d, L.trim, 1.3);
    c.save(); c.setLineDash([1.2, 5]); c.translate(3.4, 1); line(c, d, L.trim, 2); c.restore();
  }
}

/** 얼굴 바탕: 살결의 둥근 명암, 코, 볼. jaw: 0 부드러움 ~ 1 각진 턱 */
export function face(c, L) {
  const [sl, sm, sd] = L.skin;
  const deep = mix(sd, '#8a4a58', 0.4);
  // 귀
  fill(c, 'M136 88 C144 82 150 88 147 98 C145 108 140 114 135 111 Z', lin(c, 134, 88, 148, 108, [sm, sd]));
  softLine(c, 'M139 93 C143 92 143 100 139 105', deep, 1.6, 0.8);
  fill(c, FACE, lin(c, 70, 60, 142, 120, [sl, [0.45, sm], [1, sd]]));
  inside(c, FACE, () => {
    soft(c, 'M118 60 C130 80 130 110 108 140 L96 152 L150 150 L150 50 Z', sd, 8);                            // 옆얼굴 그늘
    soft(c, 'M124 118 C116 132 104 142 92 147 L100 156 L140 140 Z', deep, 5);                                  // 턱선 아래
    soft(c, 'M60 40 L146 40 L146 78 C130 70 108 74 92 70 C80 68 72 76 62 84 Z', mix(sd, '#7a4a78', 0.4), 5); // 머리카락 그늘
    soft(c, 'M99 92 a13 6 0 1 0 22 0 a13 5 0 1 0 -22 0 Z M68 92 a8 5 0 1 0 14 0 a8 5 0 1 0 -14 0 Z', mix(sd, '#a05a68', 0.35), 3.4); // 눈두덩
    glow(c, 110, 116, 17, '240,110,120', L.blush);
    glow(c, 71, 115, 10, '240,110,120', L.blush);
    soft(c, 'M96 108 a9 5 0 1 0 14 0 a9 4 0 1 0 -14 0 Z', 'rgba(255,255,255,.34)', 3); // 광대의 빛
    soft(c, 'M82 48 C90 44 104 46 110 54 C104 60 90 62 80 60 Z', 'rgba(255,255,255,.3)', 5); // 이마의 빛
    // 코: 콧대 그늘, 코끝 빛, 콧방울
    softLine(c, 'M88 88 C86 98 83 106 80 113', 'rgba(255,255,255,.4)', 2.2, 2);
    softLine(c, 'M91 94 C90 102 89.6 108 90.6 114', mix(sd, deep, 0.4), 1.6, 2.4);
    soft(c, 'M79 117 C82 121 88 121 92 117 C90 124 82 124 79 117 Z', deep, 1.4);
    // 입술 아래·인중
    soft(c, 'M82 137 C86 140 92 140 97 136 L95 141 L86 142 Z', deep, 1.8);
  });
  line(c, 'M80 117.4 C81 119.4 83 119.4 84 118.4', mix(deep, '#5a2030', 0.35), 1.1);
  softLine(c, 'M79 112.6 L79.4 113.4', '#ffffff', 2.2, 0.8);
  softLine(c, 'M66.4 72 C65.4 84 65 92 66.4 99 C64.6 103 64.8 107 68.4 111 C70 124 76 140 86 147', mix(sd, '#8a4a58', 0.6), 0.9, 0.4); // 앞 얼굴선
}

/** 눈 하나. 가로 반폭 w, 세로 반높이 h. o: { iris:[어두운,밝은], lash, lid(0~1 눈꼬리 올라감), shadow } */
function eye(c, x, y, w, h, o, far) {
  c.save();
  c.translate(x, y);
  if (far) c.scale(-1, 1); // 먼 쪽(왼쪽) 눈은 뒤집어서 눈꼬리가 바깥으로
  const up = o.lid * h;
  const shape = `M${-w} ${h * 0.2} C${-w * 0.6} ${-h * 0.9} ${w * 0.3} ${-h * 1.25} ${w} ${-up} C${w * 0.75} ${h * 0.75} ${-w * 0.35} ${h * 1.05} ${-w} ${h * 0.2} Z`;
  soft(c, shape, o.shadow, 3);
  fill(c, shape, lin(c, 0, -h, 0, h, ['#b9b4cc', [0.4, '#f4f2fa'], '#ffffff']));
  inside(c, shape, () => {
    const ir = h * 0.98;
    const ix = far ? w * 0.12 : -w * 0.12; // 같은 곳(왼쪽)을 본다
    oval(c, ix, -h * 0.06, ir * 0.88, ir, '#120c20');
    oval(c, ix, 0, ir * 0.78, ir * 0.9, rad(c, ix, h * 0.45, ir * 1.5, [o.iris[1], [0.45, mix(o.iris[0], o.iris[1], 0.45)], [0.8, o.iris[0]], '#120c20']));
    c.strokeStyle = 'rgba(255,255,255,.22)';
    c.lineWidth = 0.35;
    for (let i = 0; i < 18; i++) { // 홍채 결
      const a = (i / 18) * Math.PI * 2;
      c.beginPath(); c.moveTo(ix + Math.cos(a) * ir * 0.34, Math.sin(a) * ir * 0.38); c.lineTo(ix + Math.cos(a) * ir * 0.7, Math.sin(a) * ir * 0.82); c.stroke();
    }
    oval(c, ix, -h * 0.04, ir * 0.34, ir * 0.42, '#08050f');
    soft(c, `M${-w * 1.2} ${-h * 1.6} L${w * 1.2} ${-h * 1.6} L${w * 1.2} ${-h * 0.5} C${w * 0.3} ${-h * 0.75} ${-w * 0.5} ${-h * 0.4} ${-w * 1.2} ${h * 0.2} Z`, 'rgba(30,16,60,.7)', 1.2); // 속눈썹 그늘
    const hx = far ? ir * 0.4 : -ir * 0.3;
    oval(c, ix + hx, -h * 0.34, ir * 0.26, ir * 0.3, '#ffffff');
    oval(c, ix - hx, h * 0.42, ir * 0.15, ir * 0.13, 'rgba(255,255,255,.85)');
  });
  // 윗속눈썹: 가운데가 굵고 눈꼬리가 날렵
  fill(c, `M${-w * 1.04} ${h * 0.3} C${-w * 0.62} ${-h * 1.05} ${w * 0.3} ${-h * 1.5} ${w * 1.06} ${-up - h * 0.1} L${w * 1.34} ${-up - h * 0.62} C${w * 1.2} ${-up - h * 0.1} ${w * 1.12} ${-up + h * 0.08} ${w} ${-up + h * 0.12} C${w * 0.3} ${-h * 1.06} ${-w * 0.56} ${-h * 0.66} ${-w * 1.04} ${h * 0.3} Z`, o.lash);
  line(c, `M${-w * 0.7} ${-h * 0.82} C${-w * 0.2} ${-h * 1.6} ${w * 0.5} ${-h * 1.6} ${w * 1.02} ${-up - h * 0.72}`, 'rgba(120,60,70,.6)', 0.8); // 쌍꺼풀
  softLine(c, `M${-w * 0.3} ${h * 0.92} C${w * 0.2} ${h * 0.92} ${w * 0.7} ${h * 0.5} ${w} ${-up}`, o.lash, 0.7, 0.4);
  c.restore();
}

/** 두 눈과 눈썹. o.h 눈 크기, o.brow { color, w, tilt(안쪽이 내려가면 +) } */
export function eyes(c, o) {
  const b = o.brow;
  if (o.smile) { // 웃는 눈
    for (const d of ['M98 98 C103 89 115 88 122 96', 'M70 99 C73 91 79 90 83 96']) {
      softLine(c, d, 'rgba(120,50,40,.5)', 4, 1.6);
      line(c, d, o.lash, 2.5);
    }
  } else {
    eye(c, 110, 97, 12.4, o.h, o, false);
    eye(c, 76, 97, 7.8, o.h * 0.96, o, true);
  }
  // 눈썹: 시작은 흐리고 끝은 날렵
  const t = b.tilt;
  fill(c, `M96 ${82 + t} C103 ${77.4 + t * 0.4} 114 ${76 - t * 0.4} 127 ${82 - t * 0.5} C115 ${79.4 - t * 0.3} 104 ${81 + t * 0.5} 96.6 ${82 + t + b.w} Z`, lin(c, 96, 0, 127, 0, [mix(b.color, '#e8b8a4', 0.4), b.color]));
  fill(c, `M84 ${82 + t} C80 ${78 + t * 0.4} 74 ${77 - t * 0.2} 67.6 ${82 - t * 0.5} C74 ${80 - t * 0.2} 80 ${81 + t * 0.5} 84 ${82 + t + b.w} Z`, b.color);
}

/** 입. mood: calm · smile · stern · grin */
export function mouth(c, mood, [lip, dark]) {
  if (mood === 'grin') {
    const d = 'M80 126 C86 129 95 128.4 103 124 C102 135 95 140 89 140 C84 139.6 80.6 134 80 126 Z';
    fill(c, d, lin(c, 0, 125, 0, 140, ['#7a1e30', '#b84a54']));
    inside(c, d, () => { fill(c, 'M79 125 C86 129 96 128.4 104 123 L103 128.4 C96 132 86 132.4 80 130 Z', '#ffffff'); oval(c, 91, 139, 6, 3.6, '#e88a8c'); });
    line(c, d, dark, 1);
    fill(c, 'M97.4 129.4 L98.4 133 L100.4 128.4 Z', '#ffffff');
    return;
  }
  const r = mood === 'smile' ? -2.2 : mood === 'stern' ? 1 : 0;
  fill(c, `M80.6 ${129 + r * 0.4} C83 126.6 85.6 126.4 87.4 127.4 C90 126.2 95 127 100 ${129.4 + r} C94 130.6 86 131 80.6 ${129 + r * 0.4} Z`, lin(c, 0, 126, 0, 131, [mix(lip, dark, 0.35), lip]));
  fill(c, `M81.4 ${129.6 + r * 0.4} C86 131 94 130.8 99 ${129.8 + r} C96 134.4 91 135.4 87.6 135.2 C84.6 135 82.4 133 81.4 ${129.6 + r * 0.4} Z`, lin(c, 0, 130, 0, 135, [lip, mix(lip, '#ffffff', 0.25)]));
  softLine(c, 'M86.4 132.8 C88.6 133.4 91 133.2 92.6 132.6', 'rgba(255,255,255,.75)', 1.3, 0.7);
  line(c, `M80.4 ${129.2 + r * 0.4} C86 130.8 94 130.6 100.4 ${129.2 + r}`, dark, 0.9);
}
