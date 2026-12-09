import { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { urlArchivoCertificado } from '@/api/certificados';

const TIPOS_POR_EXTENSION = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

/**
 * Descarga el archivo del certificado (con la sesión del administrador) y lo expone como URL local.
 * Se usa un blob en lugar de apuntar el <iframe> al endpoint porque Spring Security envía
 * X-Frame-Options: DENY por defecto, lo que impediría mostrar el PDF dentro de la página.
 * Devuelve { cargando, url, tipo, error }.
 */
export function useArchivoCertificado(idCertificado, nombreArchivo) {
  const [estado, setEstado] = useState({ cargando: true, url: null, tipo: null, error: '' });

  useEffect(() => {
    const control = new AbortController();
    let urlObjeto = null;

    async function cargar() {
      try {
        const respuesta = await fetch(urlArchivoCertificado(idCertificado), { signal: control.signal });
        if (!respuesta.ok) throw new Error('No se pudo cargar el archivo del certificado.');
        const blob = await respuesta.blob();
        const extension = nombreArchivo?.split('.').pop()?.toLowerCase();
        const tipo = blob.type && blob.type !== 'application/octet-stream' ? blob.type : TIPOS_POR_EXTENSION[extension];
        if (!tipo) throw new Error('Este formato no tiene vista previa.');
        urlObjeto = URL.createObjectURL(new Blob([blob], { type: tipo }));
        setEstado({ cargando: false, url: urlObjeto, tipo, error: '' });
      } catch (e) {
        if (e.name !== 'AbortError') setEstado({ cargando: false, url: null, tipo: null, error: e.message });
      }
    }
    cargar();

    return () => {
      control.abort();
      if (urlObjeto) URL.revokeObjectURL(urlObjeto);
    };
  }, [idCertificado, nombreArchivo]);

  return estado;
}

/**
 * Vista previa del certificado dentro del modal de revisión.
 * Llama a onVisto cuando el archivo terminó de mostrarse (PDF o imagen).
 */
export function VistaPreviaCertificado({ archivo, titulo, onVisto }) {
  const { cargando, url, tipo, error } = archivo;

  if (cargando) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex h-[40vh] flex-col items-center justify-center gap-3 rounded-lg border border-border bg-muted/60 text-sm text-muted-foreground"
      >
        <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
        Cargando vista previa…
      </div>
    );
  }

  if (error) {
    return (
      <p
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
      >
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{error} Usá «Abrir en una pestaña nueva» para revisar el documento.</span>
      </p>
    );
  }

  if (tipo === 'application/pdf') {
    return (
      <iframe
        src={url}
        title={titulo}
        onLoad={onVisto}
        className="h-[55vh] w-full rounded-lg border border-border bg-white"
      />
    );
  }

  return (
    <div className="flex max-h-[55vh] justify-center overflow-auto rounded-lg border border-border bg-muted/60 p-2">
      <img src={url} alt={titulo} onLoad={onVisto} className="h-auto max-w-full object-contain" />
    </div>
  );
}
