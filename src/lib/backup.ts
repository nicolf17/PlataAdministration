import path from "node:path";
import fs from "node:fs";

// Junto a la base (en Fly: /data/backups). BACKUP_DIR permite cambiarlo.
function backupDir(): string {
  if (process.env.BACKUP_DIR) return process.env.BACKUP_DIR;
  const db = (process.env.DATABASE_URL ?? "").replace(/^file:/, "");
  return path.join(path.dirname(db || "."), "backups");
}
const RETENTION_DAYS = 7;

/** Ejecutar una vez al día: hacer copia de la BD y borrar las viejas. */
export async function dailyBackup(db: { backup: (destination: string) => Promise<unknown> }) {
  // Asegurar que el directorio existe.
  try {
    await fs.promises.mkdir(backupDir(), { recursive: true });
  } catch {
    // Si falla el mkdir (permissions, etc.), silenciamos y seguimos.
  }

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const dateKey = `${yyyy}-${mm}-${dd}`;
  const backupPath = path.join(backupDir(), `plata-${dateKey}.db`);

  try {
    // better-sqlite3 tiene un método .backup() que copia la base de datos.
    // La ruta destino debe terminar en .db para que sea una copia completa.
    await db.backup(backupPath);

    // Limpiar copias antiguas (> RETENTION_DAYS).
    await cleanOldBackups();

    return { ok: true, path: backupPath, date: dateKey };
  } catch (e) {
    console.error("Backup diario falló:", e);
    return { ok: false, error: (e as Error).message };
  }
}

async function cleanOldBackups(): Promise<void> {
  // Leer el directorio y borrar archivos más viejos que RETENTION_DAYS.
  try {
    const entries = await fs.promises.readdir(backupDir());

    for (const name of entries) {
      if (!name.startsWith("plata-") || !name.endsWith(".db")) continue;
      const stat = await fs.promises.stat(path.join(backupDir(), name));
      const ageDays = (Date.now() - Number(stat.mtime)) / (1000 * 60 * 60 * 24);
      if (ageDays > RETENTION_DAYS) {
        await fs.promises.unlink(path.join(backupDir(), name));
      }
    }
  } catch {
    // Si el directorio no existe o no hay permisos, ignorar.
  }
}

/** Obtener la lista de backups disponibles. */
export async function listBackups(): Promise<Array<{ name: string; date: string; size: number }>> {
  const files: Array<{ name: string; date: string; size: number }> = [];

  try {
    const entries = await fs.promises.readdir(backupDir());

    for (const name of entries) {
      if (!name.startsWith("plata-") || !name.endsWith(".db")) continue;
      const stat = await fs.promises.stat(path.join(backupDir(), name));
      const date = new Date(stat.mtime);
      files.push({
        name,
        date: `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, "0")}-${date.getDate().toString().padStart(2, "0")}`,
        size: stat.size,
      });
    }
  } catch {
    // Silencioso.
  }

  // Devolver ordenadas de la más nueva a la más vieja.
  return files
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((f) => ({ name: f.name, date: f.date, size: f.size }));
}