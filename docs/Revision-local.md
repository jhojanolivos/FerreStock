# Revisión local de FerreStock

Se conservan React, Hono, Node.js y SQLite. El servidor escucha en 127.0.0.1. Se retiraron la vista previa externa y los enlaces de acceso de la plataforma en la gestión de usuarios. La compilación produce también el archivo que abre Windows. Si hay dependencias instaladas, el iniciador recompila y se detiene ante errores.

## Validación en una copia

- Node.js 24.24.0. Instalación limpia con npm ci. npm audit pasó de cuatro avisos moderados a cero al actualizar esbuild y fijar la versión indirecta de @esbuild-kit/core-utils. Hay dos paquetes obsoletos de Drizzle Kit. Revisar la sustitución de versión al actualizar Drizzle.
- npm test superó las 12 pruebas. npm run db:generate no detectó cambios de esquema.
- El paquete local respondió HTTP 200 para /, /app.js y /api/sesion. SQLite devolvió ok en integrity_check.
- Git excluye datos, respaldos, dependencias y archivos temporales. Se incluyen el iniciador y el paquete para usarlo sin instalación. Antes de publicar, recompilar y revisar los archivos que se incorporarán.

## Pendientes del ACA

Verificar manualmente el acceso de ambos roles y las pantallas. Reunir capturas y matriz de pruebas, revisar los diagramas y completar cronograma, responsabilidades y conclusiones individuales. Integrar las evidencias y los enlaces en un PDF. Preparar una sustentación de cinco minutos como máximo con todos los integrantes en cámara, demostración y pruebas en vivo. La publicación del repositorio y del video queda pendiente.
