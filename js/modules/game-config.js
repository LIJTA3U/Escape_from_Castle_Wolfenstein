export const weapons=[
 {name:'LUGER P08',rarity:'COMMON',color:'#b9c6cc',mag:12,ammo:12,reloads:4,damage:1,rate:.28,speed:13,spread:0.02,kind:'bullet',label:'Пистолет'},
 {name:'TRENCH SMG',rarity:'UNCOMMON',color:'#63cba8',mag:30,ammo:30,reloads:2,damage:1,rate:.095,speed:15,spread:.065,kind:'bullet',label:'Автомат'},
 {name:'BREACH SHOTGUN',rarity:'RARE',color:'#65a9ec',mag:6,ammo:6,reloads:3,damage:2,rate:.62,speed:12,spread:.22,pellets:5,kind:'bullet',label:'Дробовик'},
 {name:'STORM RIFLE',rarity:'EPIC',color:'#b68aec',mag:24,ammo:24,reloads:2,damage:2,rate:.16,speed:18,spread:.015,kind:'bullet',label:'Штурмовая винтовка'},
{
    name: 'PANZERFAUST',
    rarity: 'LEGENDARY',
    color: '#efb95d',
    mag: 2,
    ammo: 2,
    reloads: 0,
    damage: 99,
    rate: 1.1,
    speed: 25,
    spread: 0,
    kind: 'rocket',
    label: 'Ручной противотанковый гранатомёт'
},
{
    name: 'RAIL CANNON',
    rarity: 'LEGENDARY',
    color: '#d8f4ff',
    mag: 1,
    ammo: 1,
    reloads: 0,
    damage: 99,
    rate: 0.78,
    speed: 34,
    spread: 0,
    kind: 'rail',
    label: 'Рельсовая пушка'
},
{
    name: 'TESLA GUN',
    rarity: 'UNIQUE',
    color: '#83eaff',
    mag: 45,
    ammo: 45,
    reloads: 2,
    damage: 1.7,
    rate: 0.16,
    speed: 0,
    spread: 0,
    kind: 'tesla',
    label: 'Электропушка'
},
 {name:'TESLA GUN',rarity:'UNIQUE',color:'#83eaff',mag:45,ammo:45,reloads:2,damage:1.7,rate:.16,speed:0,spread:0,kind:'tesla',label:'Электропушка'}
];
export const enemyTypes=[
 {name:'Пехотинец вермахта',kind:'soldier',hp:2,color:'#56634f',armor:'#3d493f',range:660,fire:1.0},
 {name:'Штурмовик вермахта',kind:'soldier',hp:3,color:'#69745b',armor:'#414c42',range:720,fire:1.1},
 {name:'Полевой разведчик',kind:'soldier',hp:2,color:'#77745a',armor:'#4c5144',range:600,fire:1.25},
 {name:'Мутант-гренадёр',kind:'mutant',hp:5,color:'#8c5146',armor:'#394039',range:570,fire:1.25},
 {name:'Мутант-охотник',kind:'mutant',hp:4,color:'#9a755b',armor:'#343c35',range:620,fire:1.0},
 {name:'Боевой автоматон',kind:'robot',hp:7,color:'#8b989d',armor:'#46525a',range:760,fire:1.35},
 {name:'Тяжёлый робот',kind:'robot',hp:11,color:'#b0a18a',armor:'#5d5d5b',range:820,fire:1.8},
 {name:'Боевая овчарка',kind:'dog',hp:3,color:'#b28a5e',armor:'#3d3630',range:0,fire:99},
 {name:'Элитный боец СС',kind:'ss',hp:5,color:'#272b2d',armor:'#161c20',range:760,fire:.9},
 {name:'Лопер',kind:'looper',hp:6,color:'#829b78',armor:'#39463f',range:390,fire:2.6},
{name:'Geist',kind:'geist',hp:2,color:'#9dd8d1',armor:'#5a8d91',range:780,fire:2.4},
 {name:'Ubermutant',kind:'uber',hp:34,color:'#9b7045',armor:'#493522',range:760,fire:3.5}
];
