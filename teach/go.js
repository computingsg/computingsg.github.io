// The G3 page used to live at this address. Pack links made then still work: they are sent on to g3/.
const go = () => { if (/^#[st]1-/.test(location.hash)) location.replace('g3/' + location.hash); };
addEventListener('hashchange', go);
go();
