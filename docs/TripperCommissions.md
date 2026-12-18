# Comisiones de Tripper

Santiago, las comisiones de Tripper ya están activas en https://getrandomtrip.com. Así se usan.

## Cómo comparte un Tripper su enlace

En Tripper OS, entra a Configuración, sección URL de Perfil, y usa Copiar enlace. El enlace tiene esta forma: `https://getrandomtrip.com/trippers/su-usuario`. También funciona agregar `?tripper=su-usuario` a cualquier página. No hay un directorio público de Trippers en el menú. El enlace personal es la vía para llegar a sus experiencias.

Quien abre ese enlace ve la barra “Estás viendo experiencias curadas por {nombre}.” Puede cerrarla y sigue en las experiencias de ese Tripper. “Ver experiencias generales de Randomtrip” lo saca de ese Tripper. Si paga después de eso, la reserva queda sin Tripper de landing.

## Qué queda guardado

Hay dos datos distintos:

- **Quién lo refirió.** Al crear la cuenta, el campo Referido por viene preseleccionado con el primer Tripper cuyo enlace abrió. Puede elegir Ninguno. Esa elección queda fija. Un enlace posterior no la cambia.
- **El Tripper de landing.** Es el Tripper del enlace activo en el momento del pago. Se congela ahí, con la tarifa de ese momento. Un cambio de tarifa posterior no reescribe reservas ya pagadas.

## Cuánto gana cada uno

Las tres comisiones se calculan sobre la misma reserva y no se descuentan entre sí.

- **Tu landing:** el Porcentaje de Ganancia de ese Tripper sobre el margen. Si no tiene uno cargado, es 15%.
- **Viajero vinculado:** 2% de las ventas netas para el Tripper que refirió al viajero, cuando la reserva se pagó desde el enlace de otro Tripper o directo en Randomtrip, sin enlace de Tripper activo. Si el viajero y el landing son el mismo Tripper, no se suma este 2%.
- **Tripper que referiste:** el Porcentaje de ganancia por referidos, sobre el margen, para quien refirió al Tripper de landing. Si no tiene uno cargado, es 5%. Es un solo nivel. No reduce la comisión del Tripper de la reserva.

El margen es lo cobrado, menos reembolsos, impuestos trasladados, transporte, hotel, actividades, extras y la comisión de Stripe. Las ventas netas son lo cobrado, menos reembolsos e impuestos trasladados. Si el Tripper compró el viaje, su comisión de esa reserva es 0. Una reserva de XSED hecha desde un enlace de Tripper acredita a ese Tripper igual. El precio de la XSED no cambia.

## Qué ve el Tripper

En Ganancias (`/dashboard/tripper/earnings`) cada reserva aparece con su estado:

- Pendiente de cálculo, hasta que los costos estén finales y se conozca la comisión de Stripe. Ahí no hay monto.
- Calculada, cuando ya hay monto y el viaje todavía no está completado.
- A pagar, cuando el viaje está completado.
- Pagada, cuando ya registramos el pago.

En el inicio de Tripper OS, Viajeros que referiste lista a quienes se registraron desde su enlace. Desde ahí puede usar Proponer como Tripper. La propuesta no los convierte. Un admin la aprueba y el rol se otorga cuando la persona acepta la invitación.

Las reservas pagadas antes de este sistema figuran como Anterior al nuevo sistema, sin monto, hasta que un admin les defina el Tripper.

## Qué hace un admin

1. En el viaje, sección Comisiones, carga Costos de la reserva. Un campo vacío no es cero. Hay que completar impuestos trasladados, transporte, hotel, actividades y extras. Cero es válido. Después, Marcar costos como finales.
2. La comisión de Stripe se completa sola cuando Stripe la informa en USD. Si Stripe liquidó en otra moneda, escríbela a mano en Comisión de Stripe (USD). Ese valor escrito a mano se conserva.
3. Para una reserva pagada antes del sistema, usa Definir Tripper de landing. Queda solo ese Tripper, con su tarifa actual. No hay Tripper vinculado ni referente, así que no corresponde el 2% ni el 5%. Si Stripe no tiene un id de pago, escribe la comisión de Stripe a mano. Puedes corregir el Tripper hasta que los costos sean finales, y deja de poder cambiarse cuando ya se pagó una comisión de esa reserva.
4. Las tarifas se editan en el usuario, panel Rol y Acceso: Porcentaje de Ganancia y Porcentaje de ganancia por referidos. Un 0 es una tarifa pactada de 0%. Vacío usa 15% y 5%.
5. En Pagos, entra a Pagos a Trippers. Registrar pago anota una transferencia que ya hiciste por Stripe o Mercury, con su referencia. La página no envía dinero.
6. En Configuración, la pestaña Propuestas de Tripper es donde se aprueba o rechaza. Aprobar envía la invitación.

Conviene avisar a los Trippers antes de que entren a Ganancias. Las reservas anteriores no van a mostrar un monto hasta que les definamos el Tripper de landing.
