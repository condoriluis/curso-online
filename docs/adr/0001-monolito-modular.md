# ADR 0001: un solo programa, dividido en módulos
**Estado.** Aceptada
**Contexto.** Un equipo pequeño, una base de datos y un tráfico moderado.
**Opciones.** 1. Un programa con módulos. 2. Servicios separados. 3. Sitio y API por separado.
**Decisión.** Una aplicación Next.js con un módulo por área y PostgreSQL. Cobrar, dar acceso y asentar ganancias caben en una transacción.
**Consecuencias.** Se despliega y se prueba como una sola cosa. Si el video o el tráfico crecen, lo primero en separarse es el almacenamiento.
