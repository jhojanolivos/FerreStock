# Desarrollo Web · FerreStock

## Problema y alcance

En una ferretería se venden artículos por unidad y materiales por longitud, volumen o peso. Un conteo sin historial dificulta explicar faltantes y detectar qué insumos se deben reponer. FerreStock permite consultar un inventario único y reconstruir cada cambio de existencias. El alcance cubre el catálogo, el control de cantidades, la identificación de responsables y la reposición. No incluye facturación, compras a proveedores ni traslados entre sucursales.

## Arquitectura cliente-servidor y flujo de datos

```mermaid
flowchart TD
  N["Navegador con React"] -->|Petición HTTP y JSON| A["API REST con Hono"]
  A --> S{"¿Cuenta activa y autorizada?"}
  S -->|No| E["Mensaje de error"]
  S -->|Sí| V["Validación de campos y reglas"]
  V -->|Datos inválidos| E
  V -->|Operación válida| B[("SQLite local o D1 privada")]
  B -->|Saldo o registro| A
  A -->|Respuesta JSON| N
```

React divide la interfaz por tareas. Hono recibe solicitudes HTTP, verifica la sesión y autoriza cada operación antes de consultar la base. SQLite permite instalar el proyecto en un solo computador. La variante alojada usa D1 con el mismo esquema. Las sentencias parametrizadas separan los datos del código SQL. Los movimientos calculan y escriben el saldo en una sola sentencia, de modo que dos salidas consecutivas consulten el saldo vigente. El folio único permite detectar reenvíos.

## Modelo de datos

```mermaid
erDiagram
  CATEGORIAS ||--o{ PRODUCTOS : agrupa
  PRODUCTOS ||--o{ MOVIMIENTOS : registra
  USUARIOS ||--o{ MOVIMIENTOS : realiza
  USUARIOS ||--o{ PRODUCTOS : crea
  CATEGORIAS {
    int id PK
    string nombre
    string clave UK
    int version
  }
  PRODUCTOS {
    int id PK
    int categoria FK
    string codigo
    string nombre
    string unidad
    string ubicacion
    int precio
    int inicial
    int minimo
    int archivado
    int version
    string autor
  }
  MOVIMIENTOS {
    int id PK
    int producto FK
    string fecha
    int cambio
    int saldo
    string motivo
    string folio UK
    string autor
  }
  USUARIOS {
    int id PK
    string correo UK
    string nombre
    string rol
    int activo
  }
  CONFIG {
    int id PK
    string nombre
  }
```

La relación con usuarios es lógica. El autor se conserva como copia del correo autenticado. Las referencias de producto y categoría sí tienen claves foráneas. La tabla de configuración conserva el nombre elegido para el negocio. El esquema físico completo está en `drizzle/0000_inventario.sql`.

## Vistas y evidencias sugeridas

| Vista | Interacción que se puede documentar |
|---|---|
| Inventario | Buscar una referencia y filtrar productos por reponer en computador y celular |
| Categorías | Crear una categoría, renombrarla y eliminar otra que no tenga productos |
| Formulario de producto | Registrar un artículo y validar una cantidad incompatible con su unidad |
| Ficha de producto | Consultar el mínimo, editar el precio y revisar el saldo |
| Registro de movimiento | Ingresar material y probar una salida que exceda lo disponible |
| Movimientos | Contrastar el saldo inicial y los movimientos posteriores con su responsable |
| Mi cuenta | Mostrar permisos y suspensión de una cuenta sin revelar credenciales |

## Cronograma propuesto y roles

| Etapa | Trabajo | Rol | Evidencia |
|---|---|---|---|
| 1 | Delimitar reglas, unidades y relaciones | Análisis y diseño | Modelo de datos y arquitectura |
| 2 | Desarrollar servicios, permisos y persistencia | Backend | API, migración y commits |
| 3 | Integrar catálogo, formularios y movimientos | Frontend | Vistas responsivas y commits |
| 4 | Ejecutar controles y documentar resultados | QA | Suite, matriz y capturas |
| 5 | Entregar y sustentar | Todos los integrantes | PDF, repositorio y video |

Esta distribución es una propuesta. En el informe definitivo registra fechas, nombres, fichas y commits reales. Si el trabajo es individual, identifica al autor en todos los roles.

## Guion de sustentación de hasta cinco minutos

| Tiempo | Demostración |
|---|---|
| 0:00–0:30 | Presentarse en cámara, explicar el problema y distribuir las intervenciones. |
| 0:30–1:10 | Mostrar el diagrama y explicar el recorrido de una petición desde React hasta la base de datos. |
| 1:10–2:30 | Crear una categoría y un producto real, editar un dato y comprobar que persiste al recargar. |
| 2:30–3:30 | Registrar una salida, revisar responsable y saldo, y mostrar el rechazo de una cantidad excesiva. |
| 3:30–4:35 | Ejecutar npm test y explicar una prueba de permisos y otra de integridad. |
| 4:35–4:55 | Exponer un reto de integración y el aprendizaje de cada participante. |

## Para cerrar el informe

El PDF institucional requiere portada, problema y alcance, arquitectura y organización, desarrollo con capturas, matriz con evidencias, enlaces activos y conclusiones propias. Añade el repositorio Git accesible al docente y el video de YouTube público o no listado. Comprueba ambos enlaces desde una sesión sin iniciar. Incluye el enlace de despliegue solo si corresponde. La entrega escrita y la grabación requieren los datos reales de los participantes y sus evidencias.
