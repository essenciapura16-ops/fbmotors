# Conectar o Instagram e o Facebook ao painel

O painel já tem a tela de publicação. Falta criar o aplicativo na Meta e cadastrar três valores na Vercel.
Os nomes dos menus da Meta mudam com frequência; se algo estiver diferente, siga pelo objetivo do passo.

## Antes de começar

- O Instagram @fbmotorssc é profissional e está ligado à Página do Facebook.
- Quem for configurar tem **controle total** do portfólio empresarial (business.facebook.com) onde estão a Página e o Instagram.
- **Não desligue ainda o sistema atual.** Desligue a postagem automática dele só na hora da troca (passo 5),
  senão cada carro sai duas vezes.

## 1. Criar o aplicativo

1. Em developers.facebook.com, entre com a conta administradora e crie um aplicativo do tipo **Empresa**,
   ligado ao portfólio da FB Motors.
2. Adicione a **API do Instagram com login do Facebook** e o gerenciamento de Páginas.
3. Em Configurações básicas, informe a política de privacidade: `https://fbmotors.vercel.app/politica-de-privacidade`.

## 2. Gerar o token

1. Em business.facebook.com → Configurações → Usuários → **Usuários do sistema**, crie um usuário (ex.: "Site FB Motors").
2. Atribua a ele **o aplicativo, a Página e a conta do Instagram**, com permissão para criar conteúdo.
3. Gere o token para o aplicativo, com validade **Nunca expira** e estas permissões:
   `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`.
   Se a Meta recusar por falta de permissão na hora de publicar, gere de novo incluindo `ads_read`
   (a documentação pede isso quando o acesso à Página vem do portfólio).

O token vale como uma senha: não mande por WhatsApp, e-mail ou chat.

## 3. Anotar os dois números

- **ID da Página**: Configurações → Contas → Páginas.
- **ID da conta do Instagram**: Configurações → Contas → Contas do Instagram. É só número, não o @.

## 4. Cadastrar na Vercel

Projeto **fbmotors** → Settings → Environment Variables → ambiente **Production**:

| Nome | Valor |
| --- | --- |
| `META_ACCESS_TOKEN` | token do passo 2 (marque **Sensitive**) |
| `META_PAGE_ID` | ID da Página |
| `META_IG_USER_ID` | ID da conta do Instagram |

Depois é preciso publicar o site de novo para os valores valerem.

## 5. Fazer a troca

1. Coloque o aplicativo em modo **Ao vivo (Live)**. Em modo de desenvolvimento, só quem tem função no aplicativo vê os posts.
2. Desligue a postagem automática do sistema atual.
3. Publique um carro de verdade pelo painel e confira **com outra conta** se o post aparece no Instagram e no Facebook.
4. Se der errado, religue o sistema atual enquanto corrige.

## A confirmar durante a configuração

- Se a Meta vai pedir **análise do aplicativo** ou verificação da empresa. Como o uso é só nas contas da própria loja,
  é possível que não peça, mas a documentação consultada não garante.

## Como o painel se comporta

- Até 10 fotos por post, em JPEG 4:3; foto em pé ganha fundo desfocado e o carro não é cortado.
- As cópias temporárias das fotos são apagadas depois da publicação.
- **Sem confirmação**: a Meta não respondeu no fim do envio. O post pode ter saído; confira a rede antes de repetir.
- Alterar, vender ou excluir o carro no painel **não** muda nem apaga posts já feitos.
- O token fica só no servidor, nunca vai para o navegador nem para os registros.
