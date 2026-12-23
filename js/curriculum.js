function toggleAccordion(header) {
    const content = header.nextElementSibling;
    const toggle = header.querySelector('.accordion-toggle');

    // Close all other accordions
    document.querySelectorAll('.accordion-header').forEach(h => {
        if (h !== header) {
            h.classList.remove('active');
            h.nextElementSibling.classList.remove('active');
            h.querySelector('.accordion-toggle').textContent = '+';
        }
    });

    // Toggle current accordion
    header.classList.toggle('active');
    content.classList.toggle('active');
    toggle.textContent = header.classList.contains('active') ? '×' : '+';
}

document.querySelectorAll('.accordion-header').forEach(header => header.addEventListener('click', () => toggleAccordion(header)));
