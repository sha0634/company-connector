const PAGES = [
  [
    { id: 'p1', name: 'Asha Verma', role: 'Senior Engineer', company: 'Acme Corp', status: 'connect' },
    { id: 'p2', name: 'Liam Patel', role: 'Product Manager', company: 'Globex', status: 'connect' },
    { id: 'p3', name: 'Maya Chen', role: 'Staff Backend Engineer', company: 'Acme Corp', status: 'pending' },
    { id: 'p4', name: 'Noah Brooks', role: 'Design Lead', company: 'Acme Corp', status: 'connect' },
    { id: 'p5', name: 'Priya Nair', role: 'Data Scientist', company: 'Initech', status: 'connect' },
    { id: 'p6', name: 'Ethan Kim', role: 'Frontend Engineer', company: 'Acme Corp', status: 'message' }
  ],
  [
    { id: 'p7', name: 'Sofia Diaz', role: 'Engineering Manager', company: 'Acme Corp', status: 'connect' },
    { id: 'p8', name: 'Arjun Rao', role: 'Security Engineer', company: 'Acme Corp', status: 'connect' },
    { id: 'p9', name: 'Chloe Martin', role: 'Recruiter', company: 'Globex', status: 'connect' },
    { id: 'p10', name: 'Kabir Mehta', role: 'Platform Engineer', company: 'Acme Corp', status: 'pending' }
  ]
];

let currentPage = 0;
let pendingPerson = null;

const listEl = document.getElementById('peopleList');
const pageLabel = document.getElementById('pageLabel');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const modal = document.getElementById('connectModal');
const modalBody = document.getElementById('modalBody');
const cancelModalBtn = document.getElementById('cancelModalBtn');
const confirmModalBtn = document.getElementById('confirmModalBtn');

function render() {
  listEl.innerHTML = '';
  const people = PAGES[currentPage];
  pageLabel.textContent = `Page ${currentPage + 1} of ${PAGES.length}`;
  prevBtn.disabled = currentPage === 0;
  nextBtn.disabled = currentPage === PAGES.length - 1;

  for (const person of people) {
    const card = document.createElement('div');
    card.className = 'card';
    card.setAttribute('data-person-card', '');
    card.setAttribute('data-person-id', person.id);

    const meta = document.createElement('div');
    meta.className = 'meta';

    const name = document.createElement('h2');
    name.setAttribute('data-person-name', '');
    name.textContent = person.name;

    const details = document.createElement('p');
    const roleText = document.createTextNode(`${person.role} at `);
    const company = document.createElement('span');
    company.setAttribute('data-person-company', '');
    company.textContent = person.company;
    details.append(roleText, company);

    meta.append(name, details);

    const btn = document.createElement('button');
    if (person.status === 'connect') {
      btn.textContent = 'Connect';
      btn.setAttribute('data-action', 'connect');
      btn.setAttribute('aria-label', `Connect with ${person.name}`);
      btn.addEventListener('click', () => {
        pendingPerson = person;
        modalBody.textContent = `Send an invite to ${person.name} (${person.company})?`;
        modal.showModal();
      });
    } else if (person.status === 'pending') {
      btn.textContent = 'Pending';
      btn.disabled = true;
    } else {
      btn.textContent = 'Message';
      btn.setAttribute('data-action', 'message');
    }

    card.append(meta, btn);
    listEl.appendChild(card);
  }
}

prevBtn.addEventListener('click', () => {
  if (currentPage > 0) {
    currentPage -= 1;
    render();
  }
});

nextBtn.addEventListener('click', () => {
  if (currentPage < PAGES.length - 1) {
    currentPage += 1;
    render();
  }
});

cancelModalBtn.addEventListener('click', () => {
  pendingPerson = null;
  modal.close();
});

confirmModalBtn.addEventListener('click', () => {
  if (pendingPerson) {
    pendingPerson.status = 'pending';
    pendingPerson = null;
    render();
  }
  modal.close();
});

render();
