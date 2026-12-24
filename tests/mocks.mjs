import mfa from '../api/mfa.js';

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
};

export async function installMocks(page, origin, preview, errors, gists = new Map([['gmain', new Map()]])) {
  let nextId = 0;
  // raw: data.bin en base64 que baja el respaldo; si es null, la descarga se corta.
  const repo = { published: null, raw: null };

  function gist(id) {
    const files = [...gists.get(id)].map(([name, content]) => [name, {
      filename: name,
      content,
      truncated: false,
      size: content.length,
      raw_url: `https://gist.githubusercontent.com/mock/${id}/raw/${name}`,
    }]);
    return { id, owner: { login: 'mock' }, files: Object.fromEntries(files) };
  }

  async function handle(request) {
    const url = new URL(request.url());
    const method = request.method();
    const isGist = url.hostname === 'api.github.com' && /^\/gists(?:\/|$)/.test(url.pathname);
    const isRawGist = url.hostname === 'gist.githubusercontent.com';
    const isEnvio = url.href === 'https://nuestrolugar.vercel.app/api/aviso';
    const isNtfy = url.hostname === 'ntfy.sh' || isEnvio;
    // Como el servicio real: ntfy rechaza lo que publica una página.
    if (url.hostname === 'ntfy.sh' && method === 'POST') {
      errors.add('La página publicó directo en ntfy.sh');
      return request.respond({ status: 403, body: '' });
    }

    if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) {
      return request.continue();
    }
    const isEditor = url.hostname === 'api.github.com' && url.pathname === '/repos/mock/humo/contents/data.bin'
      && (method === 'OPTIONS' || repo.raw || !request.headers().accept?.includes('raw+json'));
    // El segundo factor corre con la función real y un secreto de prueba.
    if (url.href === 'https://nuestrolugar.vercel.app/api/mfa' && method === 'POST') {
      const res = { setHeader() {}, status(s) { this.s = s; return this; }, end() {},
        json(j) { return request.respond({ status: this.s, headers: cors, contentType: 'application/json', body: JSON.stringify(j) }); } };
      return mfa({ headers: { origin: 'https://ale-meses.vercel.app' }, method, body: await request.fetchPostData() }, res);
    }
    if (!isGist && !isRawGist && !isNtfy && !isEditor) return request.abort('blockedbyclient');

    const headers = {
      ...cors,
      'access-control-allow-headers': request.headers()['access-control-request-headers'] || '*',
    };
    // Un preflight rechazado también podría ocultar un intento de escritura.
    const intended = method === 'OPTIONS' ? request.headers()['access-control-request-method'] : method;
    if (preview && (((isGist || isRawGist) && ['PATCH', 'POST'].includes(intended))
        || (isNtfy && intended === 'POST'))) {
      errors.add(`Vista previa intentó escribir: ${intended} ${url.hostname}${url.pathname}`);
    }
    if (method === 'OPTIONS') {
      return request.respond({ status: 204, headers });
    }
    if (isEditor && repo.raw && request.headers().accept?.includes('raw+json')) {
      return request.respond({ status: 200, headers, body: Buffer.from(repo.raw, 'base64') });
    }
    if (isEditor) {
      if (method === 'PUT') repo.published = JSON.parse(await request.fetchPostData()).content;
      return request.respond({
        status: 200, headers, contentType: 'application/json', body: JSON.stringify({ sha: 'sha-humo' }),
      });
    }
    if (isNtfy) return request.respond({ status: 200, headers, body: '' });
    if (isRawGist) {
      const [, , id, , name] = url.pathname.split('/');
      return request.respond({
        status: 200, headers, body: gists.get(id)?.get(decodeURIComponent(name)) ?? '',
      });
    }

    let [, , id] = url.pathname.split('/');
    const json = (status, value) => request.respond({
      status, headers, contentType: 'application/json', body: JSON.stringify(value),
    });
    const creating = method === 'POST' && url.pathname === '/gists';
    if (creating) {
      id = String(++nextId).padStart(32, 'f');
      gists.set(id, new Map());
    }
    const files = gists.get(id);
    if (!files) return json(404, { message: 'Not Found' });
    if (creating || method === 'PATCH') {
      const body = await request.fetchPostData();
      // Una recarga puede cortar la petición antes de leer su cuerpo: no llegó a guardarse.
      if (body === undefined) return request.abort().catch(() => {});
      const payload = JSON.parse(body);
      for (const [name, file] of Object.entries(payload.files)) {
        if (file === null) files.delete(name);
        else files.set(name, file.content);
      }
      return json(creating ? 201 : 200, gist(id));
    }
    if (method === 'GET') return json(200, gist(id));
    if (method === 'DELETE') {
      gists.delete(id);
      return request.respond({ status: 204, headers });
    }
    return json(405, { message: 'Method Not Allowed' });
  }

  // La página solo abre dentro de las apps; cada prueba puede poner un puente más completo.
  await page.evaluateOnNewDocument(() => { window.AndroidApp ??= {}; });
  await page.setRequestInterception(true);
  page.on('request', async request => {
    try {
      await handle(request);
    } catch (error) {
      errors.add(`Mock de ${new URL(request.url()).hostname}: ${error.message}`);
      if (!request.isInterceptResolutionHandled()) await request.abort().catch(() => {});
    }
  });
  return { gists, repo };
}
