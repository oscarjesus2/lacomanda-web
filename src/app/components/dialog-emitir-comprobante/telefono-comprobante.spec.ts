import { prefijoTelefonoPorPais, telefonoComprobante } from './telefono-comprobante';

describe('Teléfono del comprobante', () => {
  it('utiliza el prefijo del país configurado', () => {
    expect(prefijoTelefonoPorPais('PE')).toBe('+51');
    expect(prefijoTelefonoPorPais('es')).toBe('+34');
    expect(prefijoTelefonoPorPais(undefined)).toBe('');
  });

  it('une el prefijo editable y el número para el envío', () => {
    expect(telefonoComprobante('+51', '987654321')).toBe('+51987654321');
    expect(telefonoComprobante('+34', '612345678')).toBe('+34612345678');
    expect(telefonoComprobante('+1', '2025550123')).toBe('+12025550123');
  });

  it('no envía un número vacío o con formato internacional inválido', () => {
    expect(telefonoComprobante('+51', '')).toBeNull();
    expect(telefonoComprobante('', '987654321')).toBeNull();
    expect(telefonoComprobante('51', '987654321')).toBeNull();
    expect(telefonoComprobante('+51', '+51987654321')).toBeNull();
    expect(telefonoComprobante('+51', '123')).toBeNull();
    expect(telefonoComprobante('+51', '12345678901234')).toBeNull();
  });
});
