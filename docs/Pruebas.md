# Matriz de pruebas de integración

Ejecución con Node.js 24.24.0 y el módulo node:test. La suite envía solicitudes HTTP en memoria al servidor compilado y contrasta la respuesta con los datos de SQLite. Cada prueba crea una base independiente. El archivo [ejecucion.txt](ejecucion.txt) contiene la salida de la corrida. El alcance corresponde al servidor y al almacenamiento local. Falta la validación visual en navegadores y la comprobación con cuentas reales en el sitio alojado.

| Caso | Comprobación | Resultado observado |
|---|---|---|
| 01 | Alta, consulta, edición y eliminación de categorías | 201, 200, 200 y 200. Duplicado rechazado con 409 y consulta posterior con 404. |
| 02 | CRUD de productos y versiones simultáneas | Precio actualizado. Se rechazó la versión anterior con 409. Tras retirar el producto se obtuvo 404. |
| 03 | Referencia duplicada, categoría vinculada y baja con saldo | Las tres operaciones devolvieron 409. |
| 04 | Precio negativo, fracción por unidad, saldo directo y cambio de unidad | Las cuatro entradas inválidas devolvieron 400. |
| 05 | Entrada y salida fraccionarias | El saldo aumentó de 1,225 a 1,300 kg y quedó en cero tras la salida. Se mantuvieron tres filas de historial con autor. |
| 06 | Reenvío y sobregiro | Ambas operaciones devolvieron 409 y el saldo siguió en dos unidades. |
| 07 | Búsquedas y filtros | Se encontraron código, ubicación y texto acentuado. La referencia que no existe y el filtro de agotados devolvieron cero filas. |
| 08 | Autorización y origen | Sin sesión se obtuvo 401. El empleado pudo registrar movimientos, pero la administración y el acceso suspendido devolvieron 403. |
| 09 | Inicio y cierre de sesión local | Se bloqueó el segundo administrador. La contraseña errónea y la sesión cerrada devolvieron 401. |
| 10 | Persistencia en disco | Al reabrir SQLite se conservaron ocho unidades. |
| 11 | Listado de cuentas, alta, cambio de contraseña, suspensión y reactivación | El administrador obtuvo la lista antes y después del alta y vio el estado actualizado sin credenciales. El empleado recibió 403 al consultar la lista. El cambio de clave y la suspensión revocaron las sesiones. |
| 12 | Parámetros incorrectos y configuración | Se rechazaron nombre vacío, página cero e identificador inválido. Se recuperó el nombre guardado. |

Para repetir la ejecución usa `npm test` en la raíz del proyecto después de instalar dependencias. Captura la terminal con los resultados y ejecuta los casos en vivo durante la sustentación. Los valores usados en pruebas son exclusivos de la suite.
