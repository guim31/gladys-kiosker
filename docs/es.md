# Kiosker

Controle sus quioscos iPad [Kiosker](https://kiosker.io) desde Gladys mediante la API local de la aplicación: batería, salvapantallas, pantalla negra, página que abrir, mensajes en pantalla.

> Desarrollada sin el hardware: sus comentarios son bienvenidos.

## Qué hace la integración

- Un dispositivo de Gladys por iPad, con su batería, su estado de carga, su salvapantallas, su pantalla negra, el movimiento delante de la pantalla y el tiempo desde el último toque.
- Botones para recargar la página, volver a la página de inicio y despertar el iPad.
- Acciones de escena: abrir una página web, recargar, volver al inicio, despertar, mostrar un mensaje, ocultar el mensaje.
- Un disparador de escena cuando un quiosco se desconecta o vuelve.
- Un widget del panel con el estado de un quiosco y sus botones.

## Requisitos

- Un iPad con **Kiosker Pro** (o una suscripción a Kiosker): la API no está en la versión gratuita.
- El iPad y Gladys en la misma red local. Todo se queda en local: sin nube, sin cuenta.

## Instalación

1. En Kiosker, abra **Ajustes, API** y active el **acceso a la API**.
2. Toque **Generar token de acceso** y copie el token.
3. En Gladys, abra la configuración de la integración e introduzca, para el **iPad 1**, la dirección IP del iPad y el token. Hasta cuatro iPad.
4. La dirección admite un puerto (`192.168.1.40:8081`, 8081 por defecto) y `https://` cuando **TLS** está activado en Kiosker (se acepta el certificado autofirmado).
5. Si el **filtro IP** está activado en Kiosker, añada la dirección del servidor Gladys a la lista blanca.
6. Haga clic en **Probar la conexión** y añada los iPad desde la pestaña **Descubrir**.

El **intervalo de actualización** fija la frecuencia de lectura de cada iPad (30 segundos por defecto, de 10 segundos a una hora). El ajuste **Idioma** da nombre a las funciones de los nuevos dispositivos y al botón Cerrar de los mensajes.

## Dispositivos y funciones

| Función                            | Significado                                                                                                                                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Batería                            | Nivel de batería, en %                                                                                                                                                                               |
| Cargando                           | Enchufado (cargando o cargado)                                                                                                                                                                       |
| Salvapantallas                     | Activado: el salvapantallas puede aparecer según los ajustes de Kiosker. Desactivado: Kiosker lo impide                                                                                              |
| Pantalla negra                     | Cubre la página con una pantalla negra; desactivada, desaparece (con el mensaje, si lo hay); dura 24 horas como máximo                                                                               |
| Movimiento delante de la pantalla  | Movimiento visto por la cámara frontal recientemente (el último minuto, o las dos últimas lecturas si el intervalo es más largo) (requiere **Activar el sensor de cámara** en Kiosker, Ajustes, API) |
| Tiempo desde el último toque       | Minutos desde el último toque de la pantalla                                                                                                                                                         |
| Recargar, Inicio, Salir del reposo | Botones                                                                                                                                                                                              |

El dispositivo muestra una insignia **local** mientras el iPad responde, e **inaccesible** tras dos lecturas fallidas.

## Escenas

- **Abrir una página web en un quiosco**: una dirección completa que empiece por `http://` o `https://`.
- **Mostrar un mensaje en un quiosco**: el texto cubre la página durante el tiempo elegido (60 minutos por defecto), con un botón Cerrar salvo que usted lo desactive. **Ocultar el mensaje** lo quita.
- **Recargar**, **Volver al inicio**, **Despertar un quiosco**.
- Disparador **Quiosco en línea / sin conexión**: por ejemplo, recibir un aviso cuando el iPad de la entrada deja de responder.
- Idea: cuando el **tiempo desde el último toque** supere 15, volver a la página de inicio.

## Widget del panel

El widget **iPad Kiosker** muestra la conexión, la alimentación, el salvapantallas, la pantalla negra, el último toque y la versión de la aplicación de un quiosco, con los botones Recargar, Inicio y Despertar. Cada botón puede ocultarse en los ajustes del widget.

## Límites

- La API de Kiosker no da ni la página mostrada ni el brillo de la pantalla, e iPadOS no permite a una aplicación apagar la pantalla: esas funciones no están disponibles.
- Gladys lee el iPad; el iPad no avisa a Gladys. Un cambio aparece en la lectura siguiente.
- Kiosker debe estar abierto en el iPad para que la API responda.
- Sin TLS, el token viaja sin cifrar por la red local: active TLS en Kiosker si su red es compartida.
- Sin relación con Kiosker ni con Top North AB.

## Solución de problemas

- **Sin respuesta**: compruebe que el iPad está encendido, que Kiosker está abierto y que el acceso a la API está activado; compruebe la dirección y el puerto.
- **Token rechazado**: se ha generado un nuevo token en Kiosker; cópielo de nuevo en Gladys.
- **Dirección rechazada**: el filtro IP está activado; añada la dirección del servidor Gladys a la lista blanca.
- La función de movimiento sigue vacía: active el sensor de cámara en Kiosker, Ajustes, API.
