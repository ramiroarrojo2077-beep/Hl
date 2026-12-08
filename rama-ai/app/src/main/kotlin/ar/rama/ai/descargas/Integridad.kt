package ar.rama.ai.descargas

/**
 * SHA-256 y tamaño publicados por Hugging Face (campo lfs.oid de la API) para los
 * archivos del catálogo, consultados el 2026-12-08. Se usan sólo si el servidor no
 * informa el hash en la descarga (cabecera X-Linked-Etag), que tiene prioridad
 * porque corresponde exactamente al archivo servido aunque el repositorio cambie.
 */
object Integridad {
    data class Esperado(val bytes: Long, val sha256: String)

    private val TABLA = mapOf(
        "bartowski/Qwen_Qwen3-1.7B-GGUF/Qwen_Qwen3-1.7B-IQ3_M.gguf" to Esperado(1029366176L, "a0abdf07593f058b056531c9168e6733ed8e64cacc28750fb84f46d1044ccab6"),
        "bartowski/Qwen_Qwen3-1.7B-GGUF/Qwen_Qwen3-1.7B-IQ4_XS.gguf" to Esperado(1175689632L, "26bb1677b3dbd490e9b0e4e20b2356646f3a43819e795b39f772fdac07ba091d"),
        "bartowski/Qwen_Qwen3-1.7B-GGUF/Qwen_Qwen3-1.7B-Q3_K_M.gguf" to Esperado(1073242528L, "d544d30dbb7b2f608775d69c939a9b8d89c45df2be1a5ad1390ddc1bd7f8d6f5"),
        "bartowski/Qwen_Qwen3-1.7B-GGUF/Qwen_Qwen3-1.7B-Q4_K_M.gguf" to Esperado(1282439584L, "72c5c3cb38fa32d5256e2fe30d03e7a64c6c79e668ad84057e3bd66e250b24fb"),
        "bartowski/Qwen_Qwen3-1.7B-GGUF/Qwen_Qwen3-1.7B-Q4_K_S.gguf" to Esperado(1235220896L, "9ad5c47ea747ef747d2941ae588f3770884203efb1ba517c5a5f1418af66296d"),
        "unsloth/Qwen3-1.7B-GGUF/Qwen3-1.7B-IQ4_XS.gguf" to Esperado(1010383424L, "a02e41d3208e97a7cb224297e8d3abb22e5bb8d664362c6be4f48948a3797eec"),
        "unsloth/Qwen3-1.7B-GGUF/Qwen3-1.7B-Q3_K_M.gguf" to Esperado(939539008L, "8070f21b9763ef653289e20252592d0aab6680948f36eb5b4362d403fef09170"),
        "unsloth/Qwen3-1.7B-GGUF/Qwen3-1.7B-Q4_K_S.gguf" to Esperado(1060190784L, "71eed840867db10f14b3332e3e0bf0a36b98b762c5b0bf9e091a3e00ecd21805"),
        "Qwen/Qwen3-4B-GGUF/Qwen3-4B-Q4_K_M.gguf" to Esperado(2497280256L, "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5"),
        "ggml-org/Qwen3-4B-GGUF/Qwen3-4B-Q4_K_M.gguf" to Esperado(2497280640L, "ab27b9bfa375a178d6cba48f3ad892b94b7739659dcc7aae8058ce0ffed6b328"),
        "bartowski/Qwen_Qwen3-4B-GGUF/Qwen_Qwen3-4B-IQ3_M.gguf" to Esperado(1962896320L, "2746853ef81b0ca0f7f7f4594c2c3c776fa3fe777e1d0c396985faa1348e9070"),
        "bartowski/Qwen_Qwen3-4B-GGUF/Qwen_Qwen3-4B-IQ4_XS.gguf" to Esperado(2270751680L, "fa5c45f0899a41d33eaeeeebdc88a95c56adaf45d199dae2d2a8fcdbcce177fa"),
        "bartowski/Qwen_Qwen3-4B-GGUF/Qwen_Qwen3-4B-Q3_K_M.gguf" to Esperado(2075618240L, "29183d72b1b4e9666287d82acb9aea189512c99cb3bf6d9c77c4a43ebcb30414"),
        "bartowski/Qwen_Qwen3-4B-GGUF/Qwen_Qwen3-4B-Q4_K_M.gguf" to Esperado(2497280960L, "fbe1d5edd4ce802ae3ae7c7e4ab7d09789d697fdac1fc7929f8df4ca3c41bae3"),
        "bartowski/Qwen_Qwen3-4B-GGUF/Qwen_Qwen3-4B-Q4_K_S.gguf" to Esperado(2383309760L, "b3c7f6eab31e251a15e7b2d19a7fe3efc8c27d11175e878583867015b5d42177"),
        "unsloth/Qwen3-4B-GGUF/Qwen3-4B-IQ4_XS.gguf" to Esperado(2270752032L, "82aa8394fd5b43eea0c287c88ae932b22f90e192e1288cff94bc39e2d5a97c01"),
        "unsloth/Qwen3-4B-GGUF/Qwen3-4B-Q3_K_M.gguf" to Esperado(2075618592L, "e78ff54a67f3b3f57e637fbf0770d5b73c1e215ea7c0153980f1e8140c2b2486"),
        "unsloth/Qwen3-4B-GGUF/Qwen3-4B-Q4_K_S.gguf" to Esperado(2383310112L, "78cea0ccfd5fd7af5761f7dfdeebd2ec8f04328be0f1e6f70e2213a6f1309bc9"),
        "Qwen/Qwen3-8B-GGUF/Qwen3-8B-Q4_K_M.gguf" to Esperado(5027783488L, "d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785"),
        "bartowski/Qwen_Qwen3-8B-GGUF/Qwen_Qwen3-8B-Q4_K_M.gguf" to Esperado(5027784224L, "54fffa050078e984116639c83dfb64b5aa6d4cd474e018b076777c632bbccccd"),
        "bartowski/Qwen_Qwen3-8B-GGUF/Qwen_Qwen3-8B-Q4_K_S.gguf" to Esperado(4802012704L, "3672483a71bb93e2a18c1c1b8ca39e0b7018ce877ca8aff3df6539184a042fb0"),
        "unsloth/Qwen3-8B-GGUF/Qwen3-8B-Q4_K_S.gguf" to Esperado(4802012992L, "a0f19938dcdc036ac66a817a34a694fc64d1e2301653a2aaa0380f35df3dcb3c"),
        "bartowski/Qwen2.5-Coder-3B-Instruct-GGUF/Qwen2.5-Coder-3B-Instruct-IQ3_M.gguf" to Esperado(1488895232L, "f993aaed4624ec2350cb32ca6d9514f6e07d728a1c86b06d4c5d18ed4762839a"),
        "bartowski/Qwen2.5-Coder-3B-Instruct-GGUF/Qwen2.5-Coder-3B-Instruct-IQ4_XS.gguf" to Esperado(1739095296L, "a32dafba2f8eddf0816800ad40eb4736fb8eb1905ad58a1476afd54ef42181c9"),
        "bartowski/Qwen2.5-Coder-3B-Instruct-GGUF/Qwen2.5-Coder-3B-Instruct-Q3_K_M.gguf" to Esperado(1590476032L, "27ffec3ed4c1482eeaee279f56ea5eb937921c550a528842d071ea80729d08f4"),
        "bartowski/Qwen2.5-Coder-3B-Instruct-GGUF/Qwen2.5-Coder-3B-Instruct-Q4_K_S.gguf" to Esperado(1834384640L, "0851c81acd9453da4f7405b6e3d66891aa931fa64ff38892c17b512567acaf64"),
        "unsloth/Qwen2.5-Coder-3B-Instruct-GGUF/Qwen2.5-Coder-3B-Instruct-Q3_K_M.gguf" to Esperado(1590475168L, "eff8eebf321ca59ddb1141ad05b125df74eb5414e846864252921c86121ebd81"),
        "Qwen/Qwen2.5-Coder-3B-Instruct-GGUF/qwen2.5-coder-3b-instruct-q3_k_m.gguf" to Esperado(1724178880L, "fc3937db7dda9d9ef68ce1f63b5a84ac850ec3c07578461d645e5a88509348e3"),
        "unsloth/Qwen3-1.7B-GGUF/Qwen3-1.7B-Q4_K_M.gguf" to Esperado(1107409472L, "b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897"),
        "ggml-org/Qwen3-1.7B-GGUF/Qwen3-1.7B-Q4_K_M.gguf" to Esperado(1282439264L, "d2387ca2dbfee2ffabce7120d3770dadca0b293052bc2f0e138fdc940d9bc7b5"),
        "unsloth/Qwen3-4B-GGUF/Qwen3-4B-Q4_K_M.gguf" to Esperado(2497281312L, "f6f851777709861056efcdad3af01da38b31223a3ba26e61a4f8bf3a2195813a"),
        "bartowski/Qwen_Qwen3-8B-GGUF/Qwen_Qwen3-8B-IQ3_M.gguf" to Esperado(3896620576L, "de1982c971c26a256dc2ac6d04b04f1cd20ea35e0d3ec3263320756dea66bee3"),
        "bartowski/Qwen_Qwen3-8B-GGUF/Qwen_Qwen3-8B-IQ4_XS.gguf" to Esperado(4561839648L, "0f69fe02ca9764c93bcc12ac96509bee53488114d6a7fe47764f80990c28751a"),
        "bartowski/Qwen_Qwen3-8B-GGUF/Qwen_Qwen3-8B-Q3_K_M.gguf" to Esperado(4124161568L, "c2c61b55d39ec6fc43f84b4cbbed4505fde386d4e03ed005087bfd8c69c502c3"),
        "unsloth/Qwen3-8B-GGUF/Qwen3-8B-IQ4_XS.gguf" to Esperado(4581287744L, "30a433372c4c986754e30cfaa05848ab78896d38d34b6b275b24c409857801cb"),
        "unsloth/Qwen3-8B-GGUF/Qwen3-8B-Q3_K_M.gguf" to Esperado(4124161856L, "4924cf38a3b3c4b27ead5ccb93e27027f9418738506ac50a24a70dfe8581a007"),
        "unsloth/Qwen3-8B-GGUF/Qwen3-8B-Q4_K_M.gguf" to Esperado(5027784512L, "120307ba529eb2439d6c430d94104dabd578497bc7bfe7e322b5d9933b449bd4"),
        "bartowski/Qwen2.5-Coder-3B-Instruct-GGUF/Qwen2.5-Coder-3B-Instruct-Q4_K_M.gguf" to Esperado(1929903360L, "3da3afe6cf5c674ac195803ea0dd6fee7e1c228c2105c1ce8c66890d1d4ab460"),
        "unsloth/Qwen2.5-Coder-3B-Instruct-GGUF/Qwen2.5-Coder-3B-Instruct-Q4_K_M.gguf" to Esperado(1929902496L, "32f0014400ca1c1f81e7fb5befa9b9af476ba967dcbf92bad27409228c57c5b4"),
        "Qwen/Qwen2.5-Coder-3B-Instruct-GGUF/qwen2.5-coder-3b-instruct-q4_k_m.gguf" to Esperado(2104932800L, "724fb256bec1ff062b2f65e4569e871ad2e95ab2a3989723d1769c54294730b7"),
        "bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-IQ3_XS.gguf" to Esperado(6292919648L, "e91dc539200e46e1c8e34f7f50af4ed0834d4ed8a05bfe5e2af768f516046cbe"),
        "bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-Q3_K_M.gguf" to Esperado(6702478688L, "0afb4ae42db1cf909eb2833c70d448dcd1c9a71537dcb62cb93340a254297f6a"),
        "bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-Q3_K_S.gguf" to Esperado(6052704608L, "bdadb600e0b3cbf6a579e9b371f9e36d32358ab3040a519e0e7b79e92b0cb199"),
        "bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-IQ4_XS.gguf" to Esperado(6971364704L, "3fa0db698de122e3dd8b1d996af985f4dd8dd4c1af9458747fd5b690c28db088"),
        "bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-Q4_0.gguf" to Esperado(7002846560L, "d39e4ce95a2a60c1f32b07e31d28781429642b3c6a27867a6c9bf25a4b95ba54"),
        "bartowski/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-Q4_K_S.gguf" to Esperado(7861040480L, "b6544e38b2becf488a38912589065b15106a754152b1108232ee4c61ce3eec09"),
        "JetBrains/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-MXFP4_MOE.gguf" to Esperado(7029535840L, "aa9cd4212c79106e2652697cdc957fc317b2740afb87017a167b42683ad3c2a1"),
        "JetBrains/Mellum2.1-12B-A2.5B-Instruct-GGUF/Mellum2.1-12B-A2.5B-Instruct-Q4_K_M.gguf" to Esperado(8071294048L, "38bddfb1d61e8a57cb2b8c6a5abd0b5ea01f0402c664f06925cdacbe0e1d6183"),
        "unsloth/Qwen3.5-2B-GGUF/Qwen3.5-2B-IQ4_XS.gguf" to Esperado(1172996352L, "3639f34b5ca22aa1c51f3616566eae8c355111554f6924ad97ee2652ed11c1cd"),
        "bartowski/Qwen_Qwen3.5-2B-GGUF/Qwen_Qwen3.5-2B-IQ4_XS.gguf" to Esperado(1255066720L, "79093b49cad60069a0fbacc55ac7375bc99b7ca68927201daa391f161d5e4be1"),
        "unsloth/Qwen3.5-2B-GGUF/mmproj-F16.gguf" to Esperado(668227264L, "7035e9cb8d7c6a9681d07eef9a364783e86ea4cd73faab2eabb4f43a101830c7"),
        "bartowski/Qwen_Qwen3.5-2B-GGUF/mmproj-Qwen_Qwen3.5-2B-f16.gguf" to Esperado(668227136L, "044a0ea136cca70711ae16e23b24d754b44eab6f2462d187aee4d7c7a9503d36"),
    )

    /** "repo/archivo" a partir de una URL de huggingface.co/…/resolve/main/… */
    fun clave(url: String): String? {
        val m = Regex("huggingface\\.co/(.+?)/resolve/[^/]+/(.+?)(?:\\?.*)?$").find(url) ?: return null
        return m.groupValues[1] + "/" + m.groupValues[2]
    }

    fun esperado(url: String): Esperado? = clave(url)?.let { TABLA[it] }
}
