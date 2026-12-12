// Config voor `npx @vite-pwa/assets-generator` (genereert de PNG-iconen in
// public/ uit public/icon.svg). Gelijk aan het minimal-2023-preset, maar
// zonder rand: het standaardpreset zet een dikke witte rand om het
// maskable- en Apple-icoon. icon.svg loopt al tot de rand door en de pan
// valt ruim binnen de veilige zone, dus overal padding 0.
// Bewust zonder import: het pakket staat niet in package.json, npx haalt
// het los op.
export default {
  preset: {
    transparent: { sizes: [64, 192, 512], favicons: [[48, "favicon.ico"]], padding: 0 },
    maskable: { sizes: [512], padding: 0 },
    apple: { sizes: [180], padding: 0 }
  },
  images: ["public/icon.svg"]
};
