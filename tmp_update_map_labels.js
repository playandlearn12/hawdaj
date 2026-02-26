const fs = require('fs');
const svgBoundingBox = require('svg-path-bounding-box');
const mapSvg = require('@svg-maps/saudi-arabia').default;

const mapping = {
    'ryiadh': 'riyadh',
    'mecca': 'makkah',
    'medina': 'madinah',
    'eastern-province': 'eastern',
    'al-qassim': 'qassim',
    'hail': 'hail',
    'tabuk': 'tabuk',
    'northern-borders': 'northern',
    'jizan': 'jazan',
    'najran': 'najran',
    'al-bahah': 'bahah',
    'al-jawf': 'jawf',
    'asir': 'asir'
};

const ArabicNames = {
    'riyadh': 'الرياض',
    'makkah': 'مكة المكرمة',
    'madinah': 'المدينة المنورة',
    'eastern': 'الشرقية',
    'qassim': 'القصيم',
    'hail': 'حائل',
    'tabuk': 'تبوك',
    'northern': 'الحدود الشمالية',
    'jazan': 'جازان',
    'najran': 'نجران',
    'bahah': 'الباحة',
    'jawf': 'الجوف',
    'asir': 'عسير'
};

// adjustments for center
const offset = {
    'riyadh': { x: -20, y: -20 },
    'makkah': { x: -30, y: 10 },
    'eastern': { x: 30, y: -40 },
    'tabuk': { x: 0, y: 20 },
    'jazan': { x: -5, y: 5 },
    'bahah': { x: -10, y: -5 }
};

let paths = mapSvg.locations.map(loc => {
    const id = mapping[loc.id] || loc.id;
    return `      <path id="region-${id}" d="${loc.path}" data-region="${id}" class="\${completedRegions.includes('${id}') ? 'completed' : ''}" />`;
}).join('\n');

let texts = mapSvg.locations.map(loc => {
    const id = mapping[loc.id] || loc.id;
    const bb = svgBoundingBox(loc.path);
    let cx = (bb.minX + bb.maxX) / 2;
    let cy = (bb.minY + bb.maxY) / 2;
    if (offset[id]) {
        cx += offset[id].x;
        cy += offset[id].y;
    }
    return `      <text x="${cx}" y="${cy}" text-anchor="middle" fill="rgba(255,255,255,0.9)" font-size="12" font-weight="700" pointer-events="none" style="text-shadow: 0px 1px 3px rgba(0,0,0,0.8);">${ArabicNames[id]}</text>`;
}).join('\n');

let newSvg = `<svg viewBox="${mapSvg.viewBox}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;">
${paths}
${texts}
    </svg>`;

let code = fs.readFileSync('js/map.js', 'utf8');
let result = code.replace(/<svg viewBox=.*?<\/svg>/s, newSvg);
fs.writeFileSync('js/map.js', result);
console.log('Labels added');
