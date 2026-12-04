export function prefijoTelefonoPorPais(pais: string | null | undefined): string {
  switch (pais?.trim().toUpperCase()) {
    case 'PE': return '+51';
    case 'ES': return '+34';
    default: return '';
  }
}

export function telefonoComprobante(prefijo: unknown, numero: unknown): string | null {
  const codigo = String(prefijo ?? '').trim();
  const telefono = String(numero ?? '').trim();
  if (!telefono || !/^\+[1-9][0-9]{0,2}$/.test(codigo) || !/^[0-9]+$/.test(telefono)) {
    return null;
  }

  const completo = `${codigo}${telefono}`;
  return /^\+[1-9][0-9]{7,14}$/.test(completo) ? completo : null;
}
