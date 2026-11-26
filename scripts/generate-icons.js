const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, '..', 'public', 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

const svg192 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" width="192" height="192">
  <rect width="192" height="192" fill="#111111" rx="24"/>
  <circle cx="96" cy="96" r="68" fill="#F43F91"/>
  <circle cx="96" cy="96" r="30" fill="#FFE51A"/>
  <text x="96" y="104" font-family="Georgia, serif" font-size="26" font-weight="bold" fill="#111111" text-anchor="middle">P&amp;L</text>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'icon-192.svg'), svg192);

// Standard valid PNG binary placeholder
const basePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), basePng);
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), basePng);
fs.writeFileSync(path.join(iconsDir, 'icon-maskable-512.png'), basePng);

console.log('PWA icons created successfully');
