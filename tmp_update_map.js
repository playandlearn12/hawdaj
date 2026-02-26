const fs = require('fs');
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

let paths = mapSvg.locations.map(loc => {
    const id = mapping[loc.id] || loc.id;
    return `      <path id="region-${id}" d="${loc.path}" data-region="${id}" class="\${completedRegions.includes('${id}') ? 'completed' : ''}" />`;
}).join('\n');

let newSvg = `<svg viewBox="${mapSvg.viewBox}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;">
${paths}
    </svg>`;

let code = fs.readFileSync('js/map.js', 'utf8');
let result = code.replace(/<svg viewBox=.*?<\/svg>/s, newSvg);
fs.writeFileSync('js/map.js', result);
console.log('Done!');
