function toggleAccordion(header) {
    const content = header.nextElementSibling;
    const icon = header.querySelector('.accordion-icon');
    const isActive = content.classList.contains('active');

    if (isActive) {
        content.classList.remove('active');
        header.classList.remove('active');
        icon.classList.remove('active');
    } else {
        content.classList.add('active');
        header.classList.add('active');
        icon.classList.add('active');
    }
}

function expandAll() {
    const contents = document.querySelectorAll('.accordion-content');
    const headers = document.querySelectorAll('.accordion-header');
    const icons = document.querySelectorAll('.accordion-icon');

    contents.forEach(content => content.classList.add('active'));
    headers.forEach(header => header.classList.add('active'));
    icons.forEach(icon => icon.classList.add('active'));
}

function collapseAll() {
    const contents = document.querySelectorAll('.accordion-content');
    const headers = document.querySelectorAll('.accordion-header');
    const icons = document.querySelectorAll('.accordion-icon');

    contents.forEach(content => content.classList.remove('active'));
    headers.forEach(header => header.classList.remove('active'));
    icons.forEach(icon => icon.classList.remove('active'));
}

document.querySelectorAll('.accordion-header').forEach(header => header.addEventListener('click', () => toggleAccordion(header)));
document.getElementById('expand-all').addEventListener('click', expandAll);
document.getElementById('collapse-all').addEventListener('click', collapseAll);
