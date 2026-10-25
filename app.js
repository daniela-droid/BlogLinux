// let num1=8
// let num="8"

// if (num1 === num) {
//     console.log("No son iguales")
// }else{
//      console.log("Son iguales")
// }

// const dayOfweek = 'Wenesday';

// if (dayOfweek === 'Monday'){
//     console.log("Es lunes")
// }else if(dayOfweek === 'Saturday'){
//       console.log("Sabado es dia de fiesta")
// }else if(dayOfweek === 'Friday'){
//     console.log("Es viernes")
// }else{
//     console.log("ninguno de los anteriores")
// }

// const password = prompt("ingrese nueva contrasenia");
// //pass con + de 6 caracteres
// if(password.length >= 6){
//    if (password.indexOf(' ') === -1){
//     console.log("pass validada");
// }else{
//       console.log("la pass no puede tener espacios");
// }

// }else{
//     console.log("demasiado corta, debe tener mas caracteres!");
// }
//pass sin espacios
function initSidebarSearch() {
    const searchInput = document.getElementById('site-search');
    const searchStatus = document.getElementById('search-status');
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const mobileToggle = document.getElementById('sidebar-mobile-toggle');

    if (searchInput) {
        const searchResults = document.getElementById('search-results');
        const normalize = (text) => text
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
        let searchIndexPromise;
        let searchRequest = 0;

        const getSearchIndex = () => {
            if (!searchIndexPromise) {
                const pageLinks = [
                    ...document.querySelectorAll('.sidebar-header a[href], .sidebar-menu a[href]')
                ];
                const pages = new Map();

                pageLinks.forEach((link) => {
                    const url = new URL(link.href, window.location.href);
                    if (url.origin !== window.location.origin || !url.pathname.endsWith('.html')) return;

                    url.hash = '';
                    const key = url.href;
                    const page = pages.get(key) || {
                        url: key,
                        label: link.textContent.trim(),
                        sections: [],
                        text: '',
                        title: ''
                    };

                    let parent = link.parentElement;
                    while (parent && parent !== document.querySelector('.sidebar-menu')) {
                        if (parent.matches('details')) {
                            const summary = parent.querySelector(':scope > summary');
                            if (summary) page.sections.unshift(summary.textContent.trim());
                        }
                        parent = parent.parentElement;
                    }

                    page.sections = [...new Set(page.sections)];
                    pages.set(key, page);
                });

                const currentPage = {
                    url: window.location.href.split('#')[0],
                    label: document.title || 'Página actual',
                    sections: [],
                    text: document.querySelector('main')?.textContent.trim() || '',
                    title: document.title || 'Página actual'
                };
                pages.set(currentPage.url, currentPage);

                const pageEntries = [...pages.values()];
                const fetches = window.location.protocol === 'file:'
                    ? []
                    : pageEntries
                        .filter((page) => page.url !== currentPage.url)
                        .map(async (page) => {
                            const response = await fetch(page.url);
                            if (!response.ok) {
                                throw new Error(`No se pudo cargar ${page.url}: ${response.status}`);
                            }

                            const html = await response.text();
                            const parsedPage = new DOMParser().parseFromString(html, 'text/html');
                            page.title = parsedPage.title.trim() || page.label;
                            const content = parsedPage.body.cloneNode(true);
                            content.querySelectorAll('script, style, nav, .back-link').forEach((node) => node.remove());
                            const pdfTitles = [...content.querySelectorAll('iframe[title]')]
                                .map((frame) => frame.title);
                            page.text = `${content.textContent} ${pdfTitles.join(' ')}`.replace(/\s+/g, ' ').trim();
                        });

                searchIndexPromise = Promise.allSettled(fetches).then((results) => ({
                    pages: pageEntries,
                    failures: results.filter((result) => result.status === 'rejected').length,
                    localFile: window.location.protocol === 'file:'
                }));
            }

            return searchIndexPromise;
        };

        const makeSnippet = (text, query) => {
            const normalizedText = normalize(text);
            const matchAt = normalizedText.indexOf(query);
            if (matchAt < 0) return text.slice(0, 120);

            const start = Math.max(0, matchAt - 45);
            const end = Math.min(text.length, matchAt + query.length + 75);
            return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
        };

        searchInput.addEventListener('input', async () => {
            const query = normalize(searchInput.value.trim());
            const request = ++searchRequest;
            if (searchResults) searchResults.replaceChildren();

            if (!query) {
                searchInput.setAttribute('aria-expanded', 'false');
                if (searchStatus) searchStatus.textContent = '';
                return;
            }

            if (searchStatus) searchStatus.textContent = 'Buscando en las páginas del sitio...';

            const { pages, failures, localFile } = await getSearchIndex();
            if (request !== searchRequest) return;

            const matches = pages.filter((page) =>
                normalize(`${page.title} ${page.label} ${page.sections.join(' ')} ${page.text}`).includes(query)
            );

            if (searchResults) {
                matches.slice(0, 8).forEach((page) => {
                    const suggestion = document.createElement('a');
                    suggestion.className = 'search-suggestion';
                    suggestion.href = page.url;

                    const title = document.createElement('strong');
                    title.className = 'search-suggestion-title';
                    title.textContent = page.sections.length
                        ? `${page.label} — ${page.sections.join(' / ')}`
                        : page.title;
                    suggestion.appendChild(title);

                    const snippet = makeSnippet(page.text || page.title, query);
                    if (snippet) {
                        const context = document.createElement('span');
                        context.className = 'search-suggestion-context';
                        context.textContent = snippet;
                        suggestion.appendChild(context);
                    }
                    searchResults.appendChild(suggestion);
                });
            }

            searchInput.setAttribute('aria-expanded', String(matches.length > 0));

            if (searchStatus) {
                if (matches.length) {
                    searchStatus.textContent = `${matches.length} página${matches.length === 1 ? '' : 's'} encontrada${matches.length === 1 ? '' : 's'}`;
                } else if (localFile) {
                    searchStatus.textContent = 'Abre el sitio con Live Server para buscar dentro de todas las páginas.';
                } else if (failures) {
                    searchStatus.textContent = `No hubo coincidencias; no se pudieron revisar ${failures} página${failures === 1 ? '' : 's'}.`;
                } else {
                    searchStatus.textContent = 'No se encontraron coincidencias en las páginas del sitio.';
                }

                if (matches.length && localFile) {
                    searchStatus.textContent += ' Para buscar contenido, abre el sitio con Live Server.';
                }

                if (matches.length && !localFile) {
                    searchStatus.textContent += ' El contenido dentro de PDFs incrustados no se indexa.';
                }
            }
        });
    }

    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            const sidebar = document.getElementById('sidebar');
            const bodyCollapsed = document.body.classList.toggle('sidebar-collapsed');
            const sidebarCollapsed = sidebar ? sidebar.classList.toggle('collapsed') : false;
            const isCollapsed = bodyCollapsed || sidebarCollapsed;
            const expanded = !isCollapsed;

            sidebarToggle.setAttribute('aria-expanded', String(expanded));
            sidebarToggle.setAttribute('aria-label', expanded ? 'Plegar menú' : 'Expandir menú');

            const toggleText = sidebarToggle.querySelector('span');
            if (toggleText) toggleText.textContent = expanded ? 'Plegar menú' : 'Expandir menú';

            const icon = sidebarToggle.querySelector('i');
            if (icon) icon.style.transform = expanded ? 'rotate(0deg)' : 'rotate(180deg)';

            document.querySelectorAll('.nav-details').forEach((details) => {
                if (isCollapsed) details.removeAttribute('open');
            });
        });
    }

    if (mobileToggle) {
        mobileToggle.addEventListener('click', () => {
            document.body.classList.toggle('sidebar-open');
        });
    }

    document.querySelectorAll('.nav-details').forEach((details) => details.removeAttribute('open'));

    const titulo = document.querySelector('#home, #herramientas');
    if (titulo) {
        const texto = titulo.innerText;
        titulo.innerText = '';
        let i = 0;
        function escribir() {
            if (i < texto.length) {
                titulo.innerHTML += texto.charAt(i);
                i++;
                setTimeout(escribir, 50);
            }
        }
        escribir();
    }

    const cards = document.querySelectorAll('.project-card');
    cards.forEach((card) => {
        card.addEventListener('mouseenter', () => {
            card.style.transition = 'all 0.3s ease';
            card.style.transform = 'scale(1.02)';
            card.style.borderLeft = '5px solid #17a2b8';
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'scale(1)';
            card.style.borderLeft = 'none';
        });
    });

    document.querySelectorAll('.nav-link').forEach((link) => {
        link.addEventListener('click', (e) => {
            const targetId = link.getAttribute('href');
            if (targetId && targetId.startsWith('#')) {
                const targetElement = document.querySelector(targetId);
                if (targetElement) {
                    e.preventDefault();
                    targetElement.scrollIntoView({ behavior: 'smooth' });
                }
            }
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebarSearch);
} else {
    initSidebarSearch();
}

// const day= 5;
// switch (day) {
//     case 1:
//         console.log("lunes 1");
//         break;
//     case 2:
//         console.log("martes 2");
//         break;
//     case 3:
//         console.log("miercoles 3");
//         break;
//     case 4:
//         console.log("jueves 4");
//         break;
//     case 5:
//         console.log("viernes 5");
//         break;
//     default:
//         break;
// }
document.addEventListener("DOMContentLoaded", function () {
    const titulo = document.querySelector("#mundo");

    if (titulo) {
        const texto = titulo.textContent;
        titulo.textContent = "";

        let i = 0;

        function escribir() {
            if (i < texto.length) {
                titulo.textContent += texto.charAt(i);
                i++;

                setTimeout(escribir, 50);
            }
        }

        escribir();
    }
});
