# Amigo invisible

Página para sortear el amigo invisible y mandarle a cada persona, por mail o WhatsApp, un link con quién le tocó.

**https://tapicer.github.io/amigo-invisible/**

## Cómo se usa

1. Cargá a cada persona con su mail, su WhatsApp o los dos. También podés pegar una lista.
2. Tocá **Sortear**. Puede salir cualquier combinación, salvo que alguien se toque a sí mismo.
3. Mandá los papelitos:
   - **Mail:** salen todos juntos desde tu Gmail. Hay que [configurarlo una vez](#configurar-los-mails).
   - **WhatsApp:** un botón por persona abre el chat con el mensaje escrito, y vos tocás enviar. No hay que configurar nada.

La página nunca te muestra el resultado, y los mensajes llevan un link en lugar del nombre. Así podés jugar aunque los mails queden en tu carpeta de enviados.

## Configurar los mails

Los manda un script de Google Apps Script instalado en tu cuenta. Es gratis, con un límite de [100 destinatarios por día](https://developers.google.com/apps-script/guides/services/quotas) en cuentas personales de Gmail. Conviene usar una cuenta personal, porque algunas empresas no permiten el acceso público que hace falta en el paso 4.

1. Entrá a [script.google.com](https://script.google.com) y creá un proyecto nuevo.
2. Borrá lo que aparece, pegá el contenido de [`apps-script/Code.gs`](apps-script/Code.gs) y guardá.
3. Elegí la función `configurar`, tocá **Ejecutar** y aceptá los permisos. Google avisa que la app no está verificada porque es tuya: entrá en **Configuración avanzada** para continuar. La clave aparece en el registro de ejecución.
4. Tocá **Implementar > Nueva implementación**, elegí el tipo **Aplicación web** y completá:
   - Ejecutar como: **yo**
   - Quién tiene acceso: **cualquier persona** (*Anyone*), no la opción que pide cuenta de Google
5. Copiá la URL que termina en `/exec`. En la página, después de sortear, abrí **Conexión con Gmail**, pegá la URL y la clave, y tocá **Guardar y probar**.

La URL es pública, pero el script rechaza cualquier pedido sin la clave. No subas la clave al repo. Para cambiarla, editá la propiedad `CLAVE` en **Configuración del proyecto > Propiedades de la secuencia de comandos**.

Si publicás la página en otra dirección, cambiá `SITIO` en el script. Si modificás el script, creá una versión nueva desde **Implementar > Administrar implementaciones**.

## Qué tan secreto es

- El sorteo se hace en tu navegador y queda guardado solo ahí, para poder reenviar un papelito. **Borrar todo** lo elimina.
- Los nombres van codificados en la parte del link que sigue al `#`, que no se envía a ningún servidor. No están cifrados: quien tenga un link puede abrirlo.
- Si organizás y querés hacer trampa, podés. La página evita que te enteres sin querer.
- Con 3 personas, cada una puede deducir el sorteo completo a partir de su papelito.

## Desarrollo

No tiene dependencias ni build. Hace falta Node para los tests y Python para el servidor local.

```sh
npm start   # http://127.0.0.1:8000
npm test
```

Los links apuntan a la dirección donde está abierta la página, así que el script rechaza los mails enviados desde el servidor local.
