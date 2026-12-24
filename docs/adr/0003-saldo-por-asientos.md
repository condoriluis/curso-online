# ADR 0003: el saldo es la suma de asientos
**Estado.** Aceptada
**Contexto.** Hay ventas, reembolsos, repartos, retiros y correcciones que deben poder explicarse.
**Opciones.** 1. Asientos que no cambian. 2. Un número por persona que se actualiza.
**Decisión.** Asientos. La base rechaza modificarlos o borrarlos.
**Consecuencias.** Todo saldo se puede justificar. Un error se corrige con otro asiento, nunca editando.
