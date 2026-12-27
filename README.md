# FerreStock

Sistema de inventario para ferreterías con React, Node.js y SQLite.

## Ejecución local

Instala Node.js 24 y abre una terminal en la carpeta del proyecto.

```sh
npm ci
npm start
```

En Windows también puedes abrir `Iniciar FerreStock.cmd` con Node.js 24 instalado.

Visita http://127.0.0.1:3000 y crea la cuenta de administrador en el primer inicio. Para detener el servidor, pulsa Ctrl+C.

## Inventario de prueba (opcional)

Con el servidor detenido y el inventario vacío, ejecuta `node inventario/cargar.mjs` y vuelve a iniciar el servidor. El lote incluye 120 productos y 723 movimientos simulados.

Los datos se guardan en `datos/inventario.sqlite` y quedan fuera de Git.

## Pruebas

Después de instalar las dependencias, ejecuta `npm test`.
