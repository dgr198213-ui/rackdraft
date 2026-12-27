// DXF R12: solo ASCII, porque no declara codificación.
export function escapeDxf(value: unknown): string {
  return String(value)
    .replace(/[\r\n]+/g, ' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[·—–]/g, '-').replace(/×/g, 'x').replace(/‹/g, '<').replace(/›/g, '>').replace(/”/g, '"')
    .replace(/[^\x20-\x7e]/g, '?');
}

// Cabecera con las unidades declaradas en milímetros.
export const dxfStart = () => ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '9', '$MEASUREMENT', '70', '1', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
