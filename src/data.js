// 게임의 모든 수치와 문장. 연대는 억 년 단위, 과거는 음수.
export const PLANETS = [
  { id: 'mercury', ko: '수성', kind: 0, R: 8, r: .45, au: .39, mass: .02, spin: .05, c: ['#3b3330', '#6d6058', '#a89a8c'], sea: '#0c2433', veg: '#6b4a7a', atm: '#c8b0ff', relief: .16, eco: { heat: .8, water: 0, air: 0, cloud: 0 }, creature: 'crystal', tag: '낮은 430도, 밤은 영하 180도' },
  { id: 'venus', ko: '금성', kind: 1, R: 11, r: .78, au: .72, mass: .06, spin: -.03, c: ['#6b3a18', '#a5662c', '#d3a05a'], sea: '#1b3a30', veg: '#7a2f4d', atm: '#ffcf87', relief: .08, tint: 1, eco: { heat: .9, water: 0, air: 1, cloud: 1.15 }, creature: 'jelly', tag: '이산화탄소 구름에 갇힌 온실' },
  { id: 'earth', ko: '지구', home: true, kind: 2, R: 15, r: .88, au: 1, mass: .07, spin: .16, c: ['#4a3a20', '#7a5c34', '#8d8378'], sea: '#021a3a', veg: '#16330f', atm: '#4d92ff', relief: .12, eco: { heat: .5, water: .67, air: 1, cloud: .62 }, creature: 'human', moons: 1, tag: '우리가 아는 유일한 생명의 별' },
  { id: 'mars', ko: '화성', kind: 3, R: 19, r: .6, au: 1.52, mass: .03, spin: .15, c: ['#5a2a14', '#a14e24', '#cf8a55'], sea: '#0b2c3a', veg: '#4a5a1c', atm: '#ffb38a', relief: .14, eco: { heat: .24, water: .08, air: .18, cloud: .12 }, creature: 'strider', moons: 2, tag: '말라붙은 강바닥의 행성' },
  { id: 'jupiter', ko: '목성', kind: 4, R: 27, r: 2.1, au: 5.2, mass: .6, spin: .34, gas: 1, c: ['#5a321c', '#b98a5c', '#eadfcb'], sea: '#a03a1c', atm: '#e0b080', eco: { heat: .22, water: .5, air: 1, cloud: .5 }, creature: 'whale', moons: 4, tag: '지구 1,300개가 들어가는 폭풍' },
  { id: 'saturn', ko: '토성', kind: 5, R: 36, r: 1.7, au: 9.58, mass: .3, spin: .32, gas: 1, tilt: .46, c: ['#8a6f49', '#cdb07c', '#eadcb8'], sea: '#c9a060', atm: '#e8cf9a', eco: { heat: .17, water: .4, air: 1, cloud: .4 }, creature: 'ray', moons: 2, ring: { color: '#d8c4a0' }, tag: '물에 뜰 만큼 가벼운 고리의 주인' },
  { id: 'uranus', ko: '천왕성', kind: 6, R: 44, r: 1.2, au: 19.2, mass: .14, spin: -.22, gas: 1, tilt: 1.7, c: ['#4f9fa8', '#8fd0d4', '#c4eef0'], sea: '#d8ffff', atm: '#8fe6ee', eco: { heat: .1, water: .6, air: 1, cloud: .3 }, creature: 'diamond', moons: 1, ring: { color: '#7f9aa0', dense: .16 }, tag: '옆으로 누워 도는 얼음 거인' },
  { id: 'neptune', ko: '해왕성', kind: 7, R: 51, r: 1.15, au: 30, mass: .15, spin: .23, gas: 1, tilt: .49, c: ['#12308a', '#2b5fd0', '#86b4ff'], sea: '#081848', atm: '#5a8cff', eco: { heat: .08, water: .6, air: 1, cloud: .3 }, creature: 'squid', moons: 1, tag: '초음속 바람이 부는 마지막 행성' },
];
export const CREATURES = {
  microbe: '첫 세포', trilobite: '삼엽충', tetrapod: '틱타알릭', sauropod: '용각류 공룡', mammoth: '매머드', human: '사람', heir: '초대륙의 후손',
  crystal: '태양 수정게', jelly: '구름 해파리', strider: '붉은 사막걸음이', whale: '폭풍 고래', ray: '고리 가오리', diamond: '다이아몬드 비늘고기', squid: '심연 오징어',
  cyano: '남세균', anomalo: '아노말로카리스', dragonfly: '거대 잠자리', dunk: '둔클레오스테우스', trex: '티라노사우루스', ptero: '프테라노돈', purga: '첫 영장류', croc: '악어', saber: '검치호랑이', deer: '사슴', eagle: '독수리', bluewhale: '대왕고래', flish: '하늘물고기',
  moth: '은빛 나방', cloudray: '황산 가오리', sandcrab: '모래 게', stormjelly: '번개 해파리', ringbird: '고리 새', icewhale: '얼음 고래', lantern: '등불고기',
};
const SUN0 = { sr: 3.4, sc: '#ff8c29', sh: '#ffedbd', sp: 1 };
export const ERAS = [
  { y: -45.67, name: '먼지 원반', sub: '갓 태어난 태양 둘레에서 먼지가 행성으로 뭉칩니다', heat: 1, water: 0, air: .7, cloud: .3, veg: 0, city: 0, life: 0, modern: 0, atm: '#ff7a3a', ...SUN0, sp: .8 },
  { y: -45.4, name: '명왕누대', sub: '갓 태어난 지구는 마그마의 바다입니다', heat: 1, water: 0, air: .8, cloud: .35, veg: 0, city: 0, life: 0, modern: 0, atm: '#ff7a3a', ...SUN0, sp: .8 },
  { y: -45.1, name: '거대 충돌', sub: '화성만 한 테이아가 부딪혀 달이 태어납니다', heat: .99, water: 0, air: .8, cloud: .4, veg: 0, city: 0, life: 0, modern: 0, atm: '#ff7a3a', ...SUN0, sp: .8, ev: 'theia' },
  { y: -44, name: '첫 바다', sub: '식은 지각 위로 오랜 비가 내려 바다가 됩니다', heat: .74, water: .66, air: 1, cloud: .95, veg: 0, city: 0, life: 0, modern: 0, atm: '#d99a5c', ...SUN0, sp: .8 },
  { y: -38, name: '첫 생명', sub: '바다 어딘가에서 세포가 스스로를 복제합니다', heat: .6, water: .74, air: 1, cloud: .6, veg: 0, city: 0, life: .2, modern: 0, creature: 'microbe', atm: '#d88f52', ...SUN0, sp: .84 },
  { y: -24, name: '산소 대폭발', sub: '남세균이 만든 산소로 하늘이 파래집니다', heat: .52, water: .7, air: 1, cloud: .6, veg: 0, city: 0, life: .3, modern: 0, creature: 'microbe', atm: '#7da6e0', ...SUN0, sp: .88 },
  { y: -7, name: '눈덩이 지구', sub: '적도까지 얼음이 덮습니다', heat: .1, water: .66, air: 1, cloud: .3, veg: 0, city: 0, life: .2, modern: 0, creature: 'microbe', atm: '#9cc4ff', ...SUN0, sp: .94 },
  { y: -5.4, name: '캄브리아기', sub: '눈과 껍데기를 가진 동물이 쏟아져 나옵니다', heat: .58, water: .7, air: 1, cloud: .55, veg: .08, city: 0, life: .6, modern: 0, creature: 'trilobite', atm: '#5b9aff', ...SUN0, sp: .95 },
  { y: -3.7, name: '초록 대륙', sub: '숲이 땅을 덮고 물고기가 뭍으로 올라옵니다', heat: .54, water: .66, air: 1, cloud: .6, veg: .85, city: 0, life: .7, modern: 0, creature: 'tetrapod', atm: '#4d92ff', ...SUN0 },
  { y: -1.5, name: '공룡의 시대', sub: '거대한 용각류가 숲 위로 고개를 듭니다', heat: .58, water: .68, air: 1, cloud: .6, veg: 1, city: 0, life: .8, modern: .55, creature: 'sauropod', atm: '#4d92ff', ...SUN0 },
  { y: -.66, name: '대멸종', sub: '지름 10km 소행성이 공룡의 시대를 끝냅니다', heat: .5, water: .67, air: 1, cloud: .9, veg: .3, city: 0, life: .4, modern: .85, creature: 'purga', atm: '#b08a6a', ...SUN0, ev: 'kpg' },
  { y: -.002, name: '빙하기', sub: '매머드가 얼음 벌판을 건넙니다', heat: .36, water: .64, air: 1, cloud: .5, veg: .7, city: 0, life: .85, modern: 1, creature: 'mammoth', atm: '#5b9aff', ...SUN0 },
  { y: 0, name: '인류의 시대', sub: '밤의 대륙에 불빛이 켜집니다', heat: .5, water: .67, air: 1, cloud: .62, veg: 1, city: 1, life: 1, modern: 1, creature: 'human', atm: '#4d92ff', ...SUN0 },
  { y: 2.5, name: '마지막 초대륙', sub: '대륙이 다시 하나로 뭉칩니다', heat: .62, water: .62, air: 1, cloud: .5, veg: .45, city: 0, life: .7, modern: 0, creature: 'heir', atm: '#6fa0ff', ...SUN0, sp: 1.03 },
  { y: 11, name: '끓는 바다', sub: '밝아진 태양에 바다가 증발합니다', heat: .8, water: .3, air: 1, cloud: 1, veg: 0, city: 0, life: .15, modern: 0, creature: 'microbe', atm: '#e8c9a0', ...SUN0, sr: 3.7, sp: 1.1 },
  { y: 45, name: '안드로메다 접근', sub: '두 은하가 스치거나 하나가 됩니다. 확률은 절반쯤입니다', heat: .88, water: 0, air: .5, cloud: .3, veg: 0, city: 0, life: 0, modern: 0, atm: '#e0a070', ...SUN0, sr: 4.2, sp: 1.15 },
  { y: 75.9, name: '적색거성', sub: '부푼 태양이 수성과 금성을, 아마 지구까지 삼킵니다', heat: 1, water: 0, air: 0, cloud: 0, veg: 0, city: 0, life: 0, modern: 0, atm: '#ff5a2a', sr: 15.6, sc: '#ff2f08', sh: '#ffa040', sp: .62 },
  { y: 77, name: '행성상 성운', sub: '태양이 겉옷을 벗고 백색왜성이 됩니다', heat: .3, water: 0, air: 0, cloud: 0, veg: 0, city: 0, life: 0, modern: 0, atm: '#a0c0ff', sr: .42, sc: '#7fb4ff', sh: '#f2f8ff', sp: 2.2, ev: 'nebula' },
  { y: 1e7, name: '마지막 빛', sub: '천조 년 뒤, 식어 버린 별 곁에 거인만 남습니다', heat: 0, water: 0, air: 0, cloud: 0, veg: 0, city: 0, life: 0, modern: 0, atm: '#405060', sr: .36, sc: '#4a1608', sh: '#803018', sp: .22, ev: 'end' },
];
export const LAWS = {
  kepler: ['케플러 법칙', '태양에 가까운 행성일수록 빨리 돕니다. 튕긴 행성도 타원 궤도로 돌아갑니다.'],
  escape: ['탈출 속도', '충분히 빠르면 태양의 중력을 벗어나 떠돌이 행성이 됩니다.'],
  momentum: ['운동량 보존', '합쳐진 행성은 두 행성의 질량과 운동량을 그대로 물려받습니다.'],
  impact: ['충돌 에너지', '충돌 속도가 두 배면 에너지는 네 배입니다. 빠르면 부서지고 느리면 합쳐집니다.'],
  accretion: ['강착', '흩어진 먼지와 바위는 서로를 끌어당겨 다시 행성과 위성으로 뭉칩니다. 지구도 이렇게 태어났습니다.'],
  schwarz: ['슈바르츠실트 반지름', '무엇이든 충분히 작게 누르면 블랙홀이 됩니다. 지구라면 반지름 약 9mm입니다.'],
  roche: ['로슈 한계', '위성이 너무 가까워지면 조석력에 찢겨 고리가 됩니다.'],
  lens: ['중력 렌즈', '질량이 시공간을 휘어 블랙홀 뒤의 별빛이 돌아 나옵니다.'],
  spaghetti: ['스파게티화', '머리와 발에 걸리는 중력 차이가 물체를 국수처럼 늘립니다.'],
  horizon: ['사건의 지평선', '이 선을 넘으면 빛도 돌아올 수 없습니다. 넘는 순간 몸으로 느껴지는 벽은 없지만, 그 뒤로는 모든 길이 중심으로만 납니다.'],
  dilation: ['중력 시간 지연', '블랙홀 곁의 시계는 느리게 갑니다. 다가간 행성의 자전이 느려집니다.'],
  worm: ['아인슈타인-로젠 다리', '블랙홀과 화이트홀을 잇는 통로입니다. 방정식에는 있지만 관측된 적은 없습니다.'],
  white: ['화이트홀', '블랙홀의 시간을 거꾸로 돌린 천체입니다. 질량이 있어 끌어당기지만, 안으로는 아무것도 들어갈 수 없고 나오기만 합니다. 아직 이론 속에만 있습니다.'],
  eardley: ['화이트홀의 최후', '화이트홀은 아주 불안정합니다. 바깥에서 빛이나 물질이 조금만 쌓여도 블랙홀로 무너진다고 계산됩니다.'],
  hawking: ['호킹 복사', '블랙홀도 아주 천천히 빛을 내며 증발한다고 예측됩니다.'],
  doppler: ['광행차와 도플러', '빠르게 날면 별이 앞으로 몰리고, 앞은 푸르게 뒤는 붉게 보입니다.'],
  gamma: ['시간 팽창', '광속에 가까운 여행자의 시계는 남은 이들보다 느리게 갑니다.'],
  habitable: ['생명 가능 지대', '물이 액체로 머무는 온도와 대기가 갖춰지면 생명이 자랄 수 있습니다.'],
  redgiant: ['적색거성', '중심의 수소가 바닥난 별은 수백 배로 부풀어 오릅니다.'],
  dwarf: ['백색왜성', '전자의 축퇴압이 식어 가는 별의 심장을 떠받칩니다.'],
  crunch: ['대수축', '우주가 언젠가 한 점으로 되돌아간다는 가설입니다. 지금까지 본 우리 우주는 오히려 점점 빨리 커지고 있습니다.'],
  bigbang: ['빅뱅', '뜨겁고 빽빽하던 공간 자체가 늘어나기 시작했습니다. 어느 한 곳이 아니라 모든 곳에서 일어난 일입니다.'],
  inflation: ['급팽창', '탄생 직후 1초보다 훨씬 짧은 동안 우주가 10의 26제곱 배 넘게 부풀었다는 이론입니다.'],
  nucleo: ['빅뱅 핵합성', '처음 몇 분 사이에 수소와 헬륨의 원자핵이 만들어졌습니다. 무게로 따지면 헬륨이 4분의 1입니다.'],
  cmb: ['우주 배경 복사', '38만 년째에 우주가 맑아지며 빛이 풀려났습니다. 그 빛은 지금도 온 하늘에서 옵니다.'],
  supernova: ['초신성', '무거운 별은 중심이 무너지며 터집니다. 별 속에서 만든 산소와 철이 이때 우주로 흩어집니다.'],
  pulsar: ['펄서', '초신성이 남긴 중성자별입니다. 지름 20km 남짓한 공에 태양보다 무거운 질량이 들어 있고, 전파가 등대처럼 스칩니다.'],
  binary: ['쌍성', '태양 같은 별의 절반 가까이는 짝이 있습니다. 두 별은 그 사이의 질량 중심을 함께 돕니다.'],
  reddwarf: ['붉은 왜성', '우주에서 가장 흔한 별입니다. 연료를 아껴 수조 년을 살기 때문에 늙어 죽은 것이 아직 하나도 없습니다.'],
  antimatter: ['쌍소멸', '물질과 반물질이 만나면 질량이 남김없이 빛이 됩니다. E=mc²이 끝까지 일어나는 경우입니다.'],
  hbond: ['수소 결합', '물 분자는 수소를 내밀어 이웃을 붙잡습니다. 1조분의 1초쯤마다 짝을 바꾸는 이 약한 결합이 물을 흐르게 하고 이중나선도 묶어 줍니다.'],
  cloud: ['전자 구름', '전자는 궤도를 도는 공이 아닙니다. 어디에서 발견될지 확률만 정해진 파동이고, 재는 순간 한 점으로 나타납니다.'],
  heisen: ['불확정성 원리', '위치를 좁게 가둘수록 움직임은 거세집니다. 전자가 핵으로 떨어지지 않고 원자가 크기를 갖는 까닭입니다.'],
  leap: ['양자 도약', '전자는 꼭 맞는 빛알을 삼키면 높은 상태로 뛰어오르고, 내려올 때 그 차이만큼 빛을 냅니다.'],
  strong: ['강한 핵력', '양성자끼리는 전기로 밀어내지만, 맞닿을 만큼 가까우면 파이온을 주고받는 힘이 훨씬 세게 끌어당깁니다.'],
  hoyle: ['호일 상태', '별 속에서 헬륨 핵 셋은 이 들뜬 상태를 거쳐 탄소가 됩니다. 이 상태가 없었다면 우리 몸을 이룰 탄소도 거의 없었습니다.'],
  confine: ['색 가둠', '쿼크를 떼어 내려 하면 끈에 에너지가 쌓이다가 끊어지며 새 쿼크 짝이 태어납니다. 그래서 홀로 있는 쿼크는 볼 수 없습니다.'],
  mass: ['질량의 정체', '쿼크 셋의 질량을 더해도 양성자의 1%쯤입니다. 나머지는 쿼크와 글루온이 움직이고 얽힌 에너지입니다.'],
  vacuum: ['양자 요동', '텅 빈 진공도 가만히 있지 않습니다. 장이 쉬지 않고 떨리며, 그 흔적이 원자의 빛과 전자의 자석 세기에서 재어졌습니다.'],
  planck: ['플랑크 길이', '10의 -35제곱 미터쯤입니다. 이보다 작은 곳에서는 지금의 물리 법칙이 더는 들어맞지 않으리라 봅니다.'],
  galaxy: ['은하 회전', '바깥 별도 느려지지 않고 돕니다. 보이지 않는 암흑물질의 증거입니다.'],
  cluster: ['은하단', '은하 수천 개와 뜨거운 가스를 암흑물질의 중력이 묶어 둡니다.'],
  attractor: ['거대 인력체', '우리은하도 라니아케아 초은하단의 중심을 향해 흘러갑니다.'],
  web: ['우주 거대 구조', '초기의 작은 밀도 차이가 중력으로 자라 필라멘트와 장성, 텅 빈 보이드가 됩니다.'],
};
export const PRAYERS = {
  sea: ['더 따뜻한 물을 주세요', '빛이 닿는 곳으로 가게 해 주세요', '이 껍질이 단단해지게 해 주세요'],
  beast: ['비를 내려 주세요', '풀이 다시 자라게 해 주세요', '새끼가 겨울을 넘기게 해 주세요', '하늘의 불덩이를 거두어 주세요'],
  human: ['아이가 낫게 해 주세요', '전쟁이 끝나게 해 주세요', '비를 내려 주세요', '내일 시험을 잘 보게 해 주세요', '돌아가신 분을 지켜 주세요', '길을 알려 주세요', '한 번만 더 기회를 주세요', '모두 무사히 집에 돌아오게 해 주세요'],
  alien: ['빛나는 분이여, 우리를 튕기지 마소서', '구름을 걷어 주소서', '두 번째 달을 내려 주소서', '검은 구멍을 거두어 주소서', '조금만 더 따뜻하게 해 주소서'],
};
export const SCALES = [
  { ko: '태양계', size: '해왕성 궤도 지름 약 90억 km', d: '' },
  { ko: '우리은하', size: '지름 약 10만 광년', d: '별 천억 개 이상이 도는 막대나선은하. 태양은 중심에서 2만 6천 광년 떨어져 있습니다.' },
  { ko: '국부은하군', size: '지름 약 1천만 광년', d: '우리은하와 안드로메다가 이끄는 작은 은하 무리입니다.' },
  { ko: '처녀자리 은하단', size: '약 5,400만 광년 거리', d: '은하 천 개 이상이 뜨거운 가스 속을 맴돕니다.' },
  { ko: '라니아케아 초은하단', size: '지름 약 5억 2천만 광년', d: '은하 약 10만 개가 거대 인력체를 향해 흐르는 우리의 집입니다.' },
  { ko: '우주 거대 구조', size: '수십억 광년', d: '필라멘트와 장성이 보이드를 감쌉니다. 실제 지도가 아니라 젤도비치 근사로 계산한 우주입니다.' },
];
export function yearText(y) {
  const a = Math.abs(y); if (a < 1e-5) return '현재';
  const s = y < 0 ? ' 전' : ' 후';
  if (a >= 1e4) return '약 ' + (a >= 9e6 ? '천조' : Math.round(a / 1e4).toLocaleString() + '조') + ' 년' + s;
  if (a >= 1) return (a >= 100 ? Math.round(a).toLocaleString() : a.toFixed(1)) + '억 년' + s;
  return Math.max(1, Math.round(a * 1e4)).toLocaleString() + '만 년' + s;
}
