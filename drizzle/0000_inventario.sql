CREATE TABLE `categorias` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`clave` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categorias_clave_unique` ON `categorias` (`clave`);--> statement-breakpoint
CREATE TABLE `config` (
	`id` integer PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `movimientos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`producto` integer NOT NULL,
	`fecha` text NOT NULL,
	`autor` text NOT NULL,
	`cambio` integer NOT NULL,
	`motivo` text NOT NULL,
	`folio` text NOT NULL,
	`saldo` integer NOT NULL,
	FOREIGN KEY (`producto`) REFERENCES `productos`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "saldo_valido" CHECK(saldo>=0 and cambio<>0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `movimientos_folio_unique` ON `movimientos` (`folio`);--> statement-breakpoint
CREATE INDEX `kardex` ON `movimientos` (`producto`,`id`);--> statement-breakpoint
CREATE TABLE `productos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`codigo` text NOT NULL,
	`nombre` text NOT NULL,
	`busqueda` text NOT NULL,
	`categoria` integer NOT NULL,
	`unidad` text NOT NULL,
	`ubicacion` text NOT NULL,
	`precio` integer NOT NULL,
	`minimo` integer NOT NULL,
	`inicial` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`archivado` integer DEFAULT 0 NOT NULL,
	`creado` text NOT NULL,
	`autor` text NOT NULL,
	FOREIGN KEY (`categoria`) REFERENCES `categorias`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "importes_validos" CHECK(precio>=0 and minimo>=0 and inicial>=0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `codigo_activo` ON `productos` (`codigo`) WHERE archivado=0;--> statement-breakpoint
CREATE INDEX `por_categoria` ON `productos` (`categoria`);--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`correo` text NOT NULL,
	`nombre` text NOT NULL,
	`rol` text NOT NULL,
	`activo` integer DEFAULT 1 NOT NULL,
	`identidad` text,
	`credencial` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_correo_unique` ON `usuarios` (`correo`);--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_identidad_unique` ON `usuarios` (`identidad`);--> statement-breakpoint
CREATE UNIQUE INDEX `administrador_unico` ON `usuarios` (`rol`) WHERE rol='admin';