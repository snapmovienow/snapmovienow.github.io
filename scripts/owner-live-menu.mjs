// Rendered only by the authenticated owner portal, beside Consultar soporte.
export function OwnerLiveMenu({react, request, line, disabled, RepairIcon, SwitchIcon}) {
  const [pending, setPending] = react.useState(false);
  const [notice, setNotice] = react.useState(null);
  const create = react.createElement;
  async function apply(action) {
    if (pending || disabled) return;
    setPending(true);
    setNotice(null);
    try {
      const result = await request('/api/client-support', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action, accountId: line.account_id, lineId: line.id})
      });
      const messages = {
        refreshed: 'Lista renovada en el servidor. La app la recibirá cuando vuelva a consultar los canales. Reproducción pendiente de confirmar.',
        pending: 'No se pudo confirmar una lista nueva. La próxima consulta de la app volverá a intentarlo. Puedes reintentar aquí.',
        queued: 'Cambio solicitado. Se probará otra fuente al abrir un canal. La rotación automática sigue activa.',
        automatic: 'Esta línea aún no tiene fuente asignada. Se elegirá una al abrir un canal.',
        unavailable: 'Ahora no hay otra fuente disponible. Puedes volver a intentarlo más tarde.',
        inactive: 'Comprueba la vigencia de la línea y su permiso de TV en vivo.'
      };
      if (!result?.ok || !Object.hasOwn(messages, result.state)) throw Error('invalid_response');
      let message = messages[result.state];
      if (action === 'client-support-repair-live' && result.state !== 'inactive') {
        const last = result.previous;
        if (last?.at && last.items > 0) {
          const when = new Date(last.at).toLocaleString('es', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
          message += ' Antes de este intento, la app pidió la lista el ' + when + ' y el servidor respondió con ' + last.items + ' canales. ' +
            (last.traffic ? 'Se registró tráfico de TV después.' : 'Sin tráfico de TV confirmado después.');
        } else {
          message += ' La última consulta registrada no confirma una lista completa en las últimas 48 horas.';
        }
      }
      setNotice({message, warning: ['unavailable','inactive','pending'].includes(result.state)});
    } catch (error) {
      const message = error.status === 401 ? 'La sesión venció. Vuelve a entrar desde el administrador.' :
        'No se pudo confirmar la operación. Comprueba que la línea esté sincronizada.';
      setNotice({message, warning: true});
    } finally {
      setPending(false);
    }
  }
  function button(action, icon, label) {
    return create('button', {type: 'button', disabled: disabled || pending, onClick: () => apply(action)},
      create(icon, {size: 17}), label);
  }
  return create(react.Fragment, null,
    button('client-support-repair-live', RepairIcon, 'Reparar canales'),
    button('client-support-switch-live', SwitchIcon, 'Cambiar fuente ahora'),
    (pending || notice) && create('div', {
      className: notice?.warning ? 'notice warning' : 'notice info', role: 'status'
    }, pending ? 'Comprobando la línea…' : notice.message)
  );
}
