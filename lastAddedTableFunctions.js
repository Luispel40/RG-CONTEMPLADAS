function dataDaPlanilha(texto) {
    const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((texto || "").trim());
    if (!partes) return 0;
    return new Date(Number(partes[3]), Number(partes[2]) - 1, Number(partes[1])).getTime();
}

function inicioDosUltimosSeteDias() {
    const inicio = new Date();
    inicio.setDate(inicio.getDate() - 7);
    inicio.setHours(0, 0, 0, 0);
    return inicio.getTime();
}
