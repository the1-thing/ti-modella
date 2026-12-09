/* Segna subito che c'è JavaScript e se il movimento è permesso: senza, il sito resta una pagina normale. */
document.documentElement.classList.add('js');
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('motion');
