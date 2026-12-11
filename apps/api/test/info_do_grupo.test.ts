import { describe, expect, it } from "vitest";
import { lerInfoDoGrupo } from "../src/whatsapp/evolution.js";

describe("lerInfoDoGrupo", () => {
  it("lê o GroupInfo do whatsmeow como a Evolution GO devolve, com o número no lugar do LID", () => {
    const i = lerInfoDoGrupo({
      message: "success",
      data: {
        JID: "120363000000000001@g.us",
        Name: "Obra",
        Topic: "Reforma da casa",
        IsAnnounce: true,
        IsLocked: false,
        IsParent: false,
        LinkedParentJID: "120363000000000555@g.us",
        IsJoinApprovalRequired: true,
        MemberAddMode: "admin_add",
        Participants: [
          { JID: "123456789@lid", PhoneNumber: "5551911111111@s.whatsapp.net", IsAdmin: false, IsSuperAdmin: true },
          { JID: "987654321@lid", PhoneNumber: "", IsAdmin: true, IsSuperAdmin: false },
        ],
      },
    });
    expect(i).toEqual({
      jid: "120363000000000001@g.us",
      nome: "Obra",
      descricao: "Reforma da casa",
      comunidade: false,
      daComunidade: "120363000000000555@g.us",
      soAdminsEscrevem: true,
      soAdminsEditam: false,
      soAdminsAdicionam: true,
      aprovarEntrada: true,
      participantes: [
        { jid: "5551911111111@s.whatsapp.net", lid: "123456789@lid", admin: true, dono: true },
        { jid: "987654321@lid", lid: "987654321@lid", admin: true, dono: false },
      ],
    });
  });

  it("recusa resposta sem grupo", () => {
    expect(() => lerInfoDoGrupo({ message: "success", data: null })).toThrow(/não devolveu o grupo/);
  });
});
