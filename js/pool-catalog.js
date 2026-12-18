export const FINISHES = {
  liner:  { name: 'Liner', colors: [
    { id: 'sky',   name: 'Açık mavi', c: ['#6EC6E8'] },
    { id: 'adr',   name: 'Adriyatik', c: ['#2E8FC4'] },
    { id: 'white', name: 'Beyaz',     c: ['#E9F0F2'] },
    { id: 'carib', name: 'Karayip',   c: ['#49BFAE'] },
    { id: 'sand',  name: 'Kum beji',  c: ['#D9C9A8'] },
    { id: 'grey',  name: 'Gri',       c: ['#9AA7AE'] },
    { id: 'anth',  name: 'Antrasit',  c: ['#56616A'] },
    { id: 'mos',   name: 'Mozaik desen', c: ['#3C9BD0', '#58B4E0', '#2A7FB8', '#7CC7EA'], pat: 'mosaic' } ] },
  p1225:  { name: 'Porselen 12×25', colors: [
    { id: 'white', name: 'Beyaz',     c: ['#F2F5F6'] },
    { id: 'blue',  name: 'Açık mavi', c: ['#A9DDF0'] },
    { id: 'mix',   name: 'Mavi karışım', c: ['#A9DDF0', '#7CC7E6', '#CDEBF5'] },
    { id: 'turq',  name: 'Turkuaz',   c: ['#4FC1D6'] },
    { id: 'cobalt', name: 'Kobalt',   c: ['#2F6FB5'] },
    { id: 'green', name: 'Su yeşili', c: ['#7FD1BD'] },
    { id: 'grey',  name: 'Açık gri',  c: ['#C9D1D4'] } ] },
  p3366:  { name: 'Porselen 33×66', colors: [
    { id: 'white', name: 'Beyaz',     c: ['#EEF0EF'] },
    { id: 'beige', name: 'Bej',       c: ['#DCCFB8'] },
    { id: 'grey',  name: 'Gri',       c: ['#B5BCBF'] },
    { id: 'bali',  name: 'Bali yeşili', c: ['#6F8F7E', '#7D9C8A', '#5F7F70'], g: '#9FB0A6' },
    { id: 'bstone', name: 'Mavi taş', c: ['#5E7F97', '#6C8DA5', '#527389'], g: '#9DB0BD' },
    { id: 'anth',  name: 'Antrasit',  c: ['#4A5257'], g: '#8D9498' },
    { id: 'black', name: 'Siyah',     c: ['#2B2F33'], g: '#6A7074' } ] },
  mosaic: { name: 'Cam mozaik', colors: [
    { id: 'turq',  name: 'Turkuaz karışım',  c: ['#1BA3B9', '#36C2D3', '#0E8AA6', '#5FD3E0'] },
    { id: 'aqua',  name: 'Aqua – beyaz',     c: ['#BFE9F2', '#8FD8EA', '#F2FAFB', '#5FC6E0'] },
    { id: 'navy',  name: 'Lacivert karışım', c: ['#1F4E8C', '#2D6BB0', '#153A6B', '#3D7CC4'] },
    { id: 'cobalt', name: 'Kobalt',          c: ['#1C3FA0', '#2A55C0', '#14308A', '#3D6BD8'] },
    { id: 'green', name: 'Yeşil karışım',    c: ['#2FA58B', '#3CC2A4', '#1E8470', '#62D1B8'] },
    { id: 'pearl', name: 'Sedef',            c: ['#E8EEF0', '#D6E2E6', '#F5F7F8', '#C9D9DE'] },
    { id: 'gold',  name: 'Altın dokunuş',    c: ['#1BA3B9', '#36C2D3', '#0E8AA6', '#1BA3B9', '#36C2D3', '#D9B36A'] },
    { id: 'black', name: 'Siyah inci',       c: ['#2B3238', '#3B444B', '#1F252A', '#4C5860'], g: '#7B848A' } ] },
};
export const COPINGS = {
  travertine: 'Traverten', marble: 'Mermer', granite: 'Granit', porcelain: 'Porselen tutamak', deck: 'Kompozit deck',
};
/* Çevre kaplama tonları: ilk ton dokunun doğal hâli (t yok), diğerleri aynı dokunun renklendirilmiş hâli */
export const COPING_TONES = {
  travertine: [ { id: 'classic', name: 'Klasik', c: '#D9C7A7' }, { id: 'ivory', name: 'Fildişi', c: '#E9E1CF', t: '#E9E1CF', k: .8 },
                { id: 'noce', name: 'Noce', c: '#A98866', t: '#A98866', k: 1 }, { id: 'silver', name: 'Silver', c: '#B9B7B0', t: '#B9B7B0', k: .9 } ],
  marble:     [ { id: 'white', name: 'Beyaz', c: '#ECEAE5', t: '#ECEAE5', k: .9, r: .55 }, { id: 'crema', name: 'Krema', c: '#E6D9C0', t: '#E6D9C0', k: .85, r: .55 },
                { id: 'grey', name: 'Gri', c: '#B4B7B9', t: '#B4B7B9', k: 1, r: .55 }, { id: 'black', name: 'Siyah', c: '#3A3C3F', t: '#3A3C3F', k: 1.3, r: .45 } ],
  granite:    [ { id: 'grey', name: 'Gri', c: '#8E9195' }, { id: 'light', name: 'Açık gri', c: '#B9BCBE', t: '#B9BCBE', k: .9 },
                { id: 'basalt', name: 'Bazalt', c: '#3C4045', t: '#3C4045', k: 1.1 }, { id: 'rose', name: 'Pembe granit', c: '#B59A93', t: '#B59A93', k: 1 } ],
  porcelain:  [ { id: 'white', name: 'Beyaz', c: '#E9EEF1', t: '#D9DEE1', k: .5, r: .7 }, { id: 'sand', name: 'Kum', c: '#D2C5AC', t: '#CDBFA6', k: .5, r: .7 },
                { id: 'grey', name: 'Gri', c: '#A3A9AD', t: '#9EA4A8', k: .5, r: .7 }, { id: 'anth', name: 'Antrasit', c: '#555B60', t: '#50565B', k: .6, r: .7 } ],
  deck:       [ { id: 'teak', name: 'Tik', c: '#9A6B45' }, { id: 'walnut', name: 'Ceviz', c: '#6B4730', t: '#6B4730', k: 1.1 },
                { id: 'grey', name: 'Gri', c: '#8F8D89', t: '#8F8D89', k: 1 }, { id: 'anth', name: 'Antrasit', c: '#4C4B4B', t: '#4C4B4B', k: 1.1 } ],
};
export const LED_COLORS = { white: '#FFE7B8', blue: '#39B8FF', cyan: '#3FE0D0', green: '#4BE28A', magenta: '#E45BD8', rgb: '#B86BFF' };
