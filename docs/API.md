# API de FerreStock

Todas las rutas parten de `/api`. Las escrituras reciben JSON, incluidas las eliminaciones. Se requiere una sesión válida, excepto para consultar e iniciar la sesión local. Los permisos se comprueban en el servidor.

| Método y ruta | Entrada o consulta | Resultado |
|---|---|---|
| GET /sesion | Cookie local o identidad del sitio | Cuenta, rol y modalidad de ingreso |
| POST /sesion | Local. correo, clave y nombre únicamente en la creación inicial | Inicia sesión con cookie HttpOnly |
| DELETE /sesion | Local. Objeto vacío | Cierra la sesión |
| PUT /clave | Local. actual, clave | Cambia la contraseña y revoca sesiones |
| GET /usuarios | Administración | Cuentas y estado sin contraseñas |
| POST /usuarios | Administración. nombre, correo y clave solo en local | Alta de empleado, 201 |
| PATCH /usuarios/:id | Administración. activo booleano | Suspensión o reactivación |
| GET /config | Sin parámetros | Nombre, unidades y unidades fraccionables |
| PUT /config | Administración. nombre | Actualiza el nombre |
| GET /categorias | Sin parámetros | Lista y número de productos |
| GET /categorias/:id | Identificador | Nombre y versión |
| POST /categorias | Administración. nombre | Categoría creada, 201 |
| PUT /categorias/:id | Administración. nombre, version | Renombra e incrementa versión |
| DELETE /categorias/:id | Administración. version | Elimina si no hay referencias |
| GET /productos | q, categoria, estado, pagina, limite | Lista paginada y total |
| GET /productos/:id | Identificador | Ficha con saldo actual |
| POST /productos | Administración. codigo, nombre, categoria, unidad, ubicacion opcional, precio, inicial, minimo | Producto creado, 201 |
| PUT /productos/:id | Administración. Campos del alta salvo inicial, más version | Edita datos comerciales, conserva unidad y saldo |
| DELETE /productos/:id | Administración. version | Baja lógica con saldo cero |
| GET /movimientos | q, producto, tipo, pagina | Historial, incluido el saldo inicial positivo |
| POST /movimientos | producto, tipo, cantidad, motivo, folio UUID | Operación registrada con autor y saldo, 201 |

## Convenciones

Los campos de cantidad en las **solicitudes** usan unidades de venta. En las **respuestas** se expresan en milésimas enteras. El cliente divide por 1000 para mostrar el saldo. El precio es un entero en COP. Las unidades fraccionables admiten tres decimales. Las demás deben ser enteras. El tipo de movimiento se expresa como `entrada` o `salida`. Cada intento de guardar la misma operación reutiliza su folio para impedir duplicados.

La búsqueda comprende código, nombre y ubicación, sin distinguir mayúsculas ni acentos. Los estados son `bajo` para stock menor o igual al mínimo, `agotado` para saldo cero y `disponible` para saldo superior al mínimo. La primera página es 1. El catálogo entrega 30 filas por defecto y admite hasta 100 por página.

| HTTP | Interpretación |
|---|---|
| 200 / 201 | Operación exitosa / creación |
| 400 | Datos inválidos o edición directa del saldo |
| 401 / 403 | Falta de sesión o permiso |
| 404 | Registro no encontrado |
| 409 | Duplicado, versión desactualizada, dependencia o saldo insuficiente |
| 413 / 415 / 429 | Límite del cuerpo, formato o intentos de acceso |
| 500 | Fallo interno con mensaje público genérico |

Los errores de negocio devuelven un objeto JSON con el campo `error`. La unidad se fija al crear el producto para preservar la interpretación del historial. La fecha y el correo del responsable son asignados por el servidor.
