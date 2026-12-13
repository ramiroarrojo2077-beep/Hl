"""Mini-DSL para escribir diálogos como datos.

Línea: L("nara", "seria", "Texto")      -> {"who","expr","text"}
Radio: R("orin", "alerta", "Texto")     -> línea con estática de comunicador
Narración: N("Texto")                    -> sin retrato
Eventos: DO("flag:x", "move:tomi:UU")    -> lista de eventos
Elección: CH("nara", "seria", "Texto", [("Opción", {"goto": "x"}), ...])
"""

DIALOGUES = {}


def D(id, *steps, ambient=False):
    assert id not in DIALOGUES, f"diálogo duplicado {id}"
    st = []
    for s in steps:
        if isinstance(s, list):
            st.extend(s)
        else:
            st.append(s)
    DIALOGUES[id] = {"ambient": True, "steps": st} if ambient else st
    return id


def L(who, expr, text, **kw):
    d = {"who": who, "expr": expr, "text": text}
    d.update(kw)
    return d


def R(who, expr, text, **kw):
    return L(who, expr, text, radio=True, **kw)


def N(text, **kw):
    d = {"text": text}
    d.update(kw)
    return d


def DO(*evs, **kw):
    d = {"do": list(evs)}
    d.update(kw)
    return d


def IF(cond, goto, else_=None):
    d = {"if": cond, "goto": goto}
    if else_:
        d["else"] = else_
    return d


def LABEL(name):
    return {"label": name}


def GOTO(name):
    return {"goto": name}


def END():
    return {"end": True}


def CALL(id, **kw):
    d = {"call": id}
    d.update(kw)
    return d


def CH(who, expr, text, options, **kw):
    """options: [(texto, {goto|do|end|if})]"""
    ch = []
    for o in options:
        t, extra = (o, {}) if isinstance(o, str) else o
        c = {"text": t}
        c.update(extra)
        ch.append(c)
    if who:
        d = L(who, expr, text, choices=ch, **kw)
    else:
        d = N(text, choices=ch, **kw)
    return d


QUESTS = {}


def Q(id, title, type, desc, steps, rewards=None, chapter=None):
    """steps: lista de (texto) o (texto, auto, on_done)"""
    out = []
    for s in steps:
        if isinstance(s, str):
            out.append({"text": s})
        else:
            d = {"text": s[0]}
            if len(s) > 1 and s[1]:
                d["auto"] = s[1]
            if len(s) > 2 and s[2]:
                d["on_done"] = s[2]
            out.append(d)
    QUESTS[id] = {"title": title, "type": type, "desc": desc, "steps": out, "rewards": rewards or []}
    if chapter:
        QUESTS[id]["chapter"] = chapter
