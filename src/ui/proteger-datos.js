// Mantener los datos a salvo, con un solo toque:
//   - Protección: pedir al navegador que NO borre los datos para liberar espacio
//     (navigator.storage.persist). Se pide sola al abrir la app (en Chrome no sale ninguna ventana)
//     y, si no la concede, el Inicio ofrece un botón para pedirla.
//   - Copia completa: exporta todo y abre el menú Compartir (o descarga), sin pasar por Ajustes.
//   - Recuperar: elegir un archivo de copia e importarlo (pide confirmación antes de sustituir).
// Las fechas de estos avisos se guardan en el propio móvil (localStorage), no en la copia.
import { toast } from './comun.js';
import { MODULOS, NOMBRES_MODULOS } from '../db/modelo.js';
import { exportarJSON, leerCopia, importarCopia, resumenCopia } from '../export/backup.js';
import { compartirArchivo, hoyISO } from '../export/compartir.js';
import { apuntarCopia } from '../export/recordatorio.js';

const CLAVE_PEDIDA = 'mis-practicas:proteccion-pedida';
const CLAVE_APLAZADA = 'mis-practicas:proteccion-aplazada';
const UN_DIA = 24 * 60 * 60 * 1000;
const DIAS_APLAZAR = 7;

const leer = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // sin localStorage: solo se pierde el recuerdo de cuándo se avisó
  }
};

/** 'protegido' | 'sin-proteger' | 'no-disponible' (el navegador no permite pedirlo). */
export async function estadoProteccion() {
  if (!navigator.storage?.persist || !navigator.storage?.persisted) return 'no-disponible';
  try {
    return (await navigator.storage.persisted()) ? 'protegido' : 'sin-proteger';
  } catch {
    return 'no-disponible';
  }
}

/** Al abrir la app: si los datos no están protegidos, lo pide (como mucho una vez al día). */
export async function protegerAlAbrir() {
  if ((await estadoProteccion()) !== 'sin-proteger') return;
  const ultima = Number(leer(CLAVE_PEDIDA) || 0);
  if (Date.now() - ultima < UN_DIA) return;
  guardar(CLAVE_PEDIDA, String(Date.now()));
  try {
    await navigator.storage.persist();
  } catch {
    // no pasa nada: el Inicio ofrecerá el botón
  }
}

/** ¿Mostrar en el Inicio el botón de proteger? (no, si se intentó hace poco y el navegador dijo que no) */
export function avisarProteccion() {
  const aplazada = Number(leer(CLAVE_APLAZADA) || 0);
  return Date.now() - aplazada > DIAS_APLAZAR * UN_DIA;
}

/** Botón «Proteger»: lo pide; si el navegador no lo concede, se explica y no se vuelve a insistir en unos días. */
export async function protegerAhora() {
  let concedido = false;
  try {
    concedido = await navigator.storage.persist();
  } catch {
    concedido = false;
  }
  if (concedido) {
    toast('Datos protegidos');
  } else {
    guardar(CLAVE_APLAZADA, String(Date.now()));
    alert('El navegador no lo ha permitido todavía (suele hacerlo cuando usas la app a menudo desde el icono).\n\nMientras tanto, lo que de verdad te protege es hacer copias de seguridad: la app te avisará cuando toque.');
  }
  return concedido;
}

/** Botón «Hacer copia»: copia completa en un toque. Devuelve true si se hizo (no si se canceló). */
export async function hacerCopiaCompleta() {
  try {
    const json = await exportarJSON(MODULOS);
    const resultado = await compartirArchivo(`mis-practicas-completa-${hoyISO()}.json`, json);
    if (resultado === 'cancelado') return false;
    apuntarCopia();
    toast(resultado === 'descargado' ? 'Copia descargada: guárdala en Drive o envíatela' : 'Copia lista');
    return true;
  } catch (error) {
    toast(error.message || 'No se ha podido hacer la copia');
    return false;
  }
}

/**
 * Botón «Recuperar copia»: elige el archivo, enseña qué trae, pide confirmación e importa.
 * alTerminar() se llama si se importó.
 */
export function recuperarCopia(alTerminar) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const archivo = input.files?.[0];
    if (!archivo) return;
    try {
      const copia = leerCopia(await archivo.text());
      const lineas = Object.entries(resumenCopia(copia))
        .map(([m, n]) => `• ${NOMBRES_MODULOS[m]}: ${n} registro(s)`)
        .join('\n');
      const fecha = copia.exportedAt ? new Date(copia.exportedAt).toLocaleString('es-ES') : 'desconocida';
      const ok = confirm(
        `Copia del ${fecha}.\n\n${lineas}\n\n⚠️ Se SUSTITUIRÁN tus datos actuales de estos módulos. Lo que tengas ahora en ellos se perderá.\n\n¿Continuar?`,
      );
      if (!ok) return;
      await importarCopia(copia);
      // Si la copia era completa, tus datos coinciden con ella: cuenta como tu última copia
      if (MODULOS.every((m) => copia.modulos.includes(m)) && copia.exportedAt) apuntarCopia(new Date(copia.exportedAt));
      toast('Copia importada');
      alTerminar?.();
    } catch (error) {
      alert(error.message || 'No se ha podido importar el archivo.');
    }
  });
  input.click();
}
