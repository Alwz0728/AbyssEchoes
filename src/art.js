'use strict';

// 每个字符对应一格像素。角色、战利品和界面图标共享一套色板。
const Art = (() => {
  const palette = {
    '#':'#151022', k:'#080817', w:'#fffde0', W:'#d4edff', s:'#9bb4d5', S:'#63769f', d:'#37405f',
    g:'#ffcf55', G:'#e58a32', o:'#8e462b', b:'#68332c', r:'#f23b4f', R:'#ac1739', p:'#ff9290',
    t:'#67fff4', T:'#15babb', u:'#257bbb', U:'#174288', a:'#bdff8b', A:'#65db68', h:'#289b5d', H:'#136051',
    v:'#e9b8ff', V:'#ba69ff', l:'#763bb7', L:'#482366', n:'#974e2c', N:'#cb7740', y:'#fff2a0'
  };
  const sprites = {
    ooze:[
      '....g....y....g....','....gg..gyg..gg....','....GgggggggggG....','....GGGGrprGGGG....',
      '.....#########.....','...##awwaAAAAA##...','..#awwaAAAaAAAAh#..',
      '.#awaAAAAAAAhAAhh#.','.#aaAAAhAAhhhhhHh#.','#aAahkkkhhhkkkhhHH#',
      '#AAAhkrkhhhkrkhhHH#','#AhhhhkhhhhhkhhhHH#','#hhhHHHkkwkkHHHhhH#',
      '#ahhhHHHkkkHHHhhHH#','.#HHHhhhHHHhhhHHH#.','..###############..'],
    golem:[
      '......#########......','.....#sssWWssss#.....','....#sSSttWtTSSd#....',
      '....#SSddtTtdddS#....','....#Skkkdddkkkd#....','....#Suttdddttud#....',
      '.####dSdddddddSd####.','#sWWs#dSSSSSSSd#sWWs#','#sSSd###########sSSd#',
      '#SSdd#sSsStttSs#SSdd#','.#dd#SdSStWwWtSSd#dd#.','..###dSSSstWtSSSd###.',
      '.#ssS#dSddTtTddS#Sss#','.#SSd#dddSSSSddd#dSS#','.#ddd###########ddSd#',
      '..####SSSd#dSSS#####.','....#sSSSd#dSSSs#....','....#dddd#.#dddd#....','.....####...####.....'],
    lich:[
      '....v....v....v....','....Vv..vVv..vV....','....lVvvVwVvvVl....','....gGGgggggGGg....',
      '....#WWWwwwWWW#....','...#swwwwwwwwws#...','...#WkkkWWWkkkW#...','...#WkVksWskVkW#...',
      '...#sWssSkSssWs#...','..#L#sWwwwwwWs#L#..','.#vLl#swkwkws#lLv#.',
      '#VllLL#######LLllV#','#lllglVvVgVvVlglll#','#LlglLlgvwvglLlglL#','#L#llLLlgVglLLll#L#',
      'v.#llLLLlglLLLll#.v','V#llLLLlggglLLLll#V','.#lLLLlLgggLlLLLl#.','#lLLLlL#...#LlLLLl#','#######.....#######'],
    inferno:[
      '..g.............g..','..yg....g......gy..','..Gyg..gyg....gyG..','..oGg#gryrg##ggGo..',
      '...#dgrrgrrrggd#...','..#dSSdgrrgddSSd#..','..#ddkSdggdSkddd#..','.#ddgygddddgygddd#.',
      '.#dddrgkkkkgrdddd#.','#GgddkkgyygkkddgG#','#rrgddkwwwwkddgrr#','#ddGgdddddddgGddd#',
      '#drrd#dgrygd#drrd#','#GddG#dgywgd#GddG#','.#dd#drgGgGrd#dd#.','..##dddrGrdddd##..',
      '...#dggd##dggd#...','..#ddddd##ddddd#..','..#gggg#..#gggg#..'],
    rogue:[
      '.......########......','.....##SVllLLL##.....','....#sVllLLLLLLL#....','...#sVllLllllLLLL#...',
      '..#sVllLVvVVllLLL#...','..#VlllVkkkkkkvLL#...','..#lllLkkrpkkprkL#...',
      '..#llLkkkkrkkrkkL#...','...#LllRrrppprrr#....','....##rRRRrrrRR#.....','..#prrR#ddSSdd#S#....',
      '.#rRR#SSdd#gg##Sd#..w','#RR##sSSd#dddg#dd#.wW','#R.#Sdd#Sdddddg#dwWs.',
      '##.#dd#dggggggg#gsS..','Ww..#g#llLLLLLll#G...','.sWwg#lLL###LLLl#....','..sg#ddSS#.#SSdd#....','.....####...####.....'],
    mage:[
      '.........#gg##........','........#gVvVl#.......','.......#gVllLL##......','......#VvlLLLLLl#.....',
      '.....#VVlLLgLLLLL#....','....#VvllllllLLL#.....','....#ggggggggggg#...v.',
      '..##vVvVVVVllllLl##vWv','.#vVVVVVlllllLLLLL#VvV','..###kkktkkktkkk##.gVg',
      '....#LkktkkktkkL#..ggg','....#lLkkkkkkkLl#...G.','...#vVllgggggllVv#..G.',
      '..#vVlllggwgllLVVl#gG.','..#VlLLLlgglLLLllL#nG.','..#g##LVLlglLLLl##..n.',
      '....#VlLLlglLLLl#...n.','...#VlLLLlglLLLLl#..n.','..#VlLLLllgllLLLLl#.n.','..#ggggggggggggggg#.n.','...#######.#######....'],
    ranger:[
      '..............aa....','........##..aaA.....','......##aA#aAh......','.....#aAAAhhH##.....',
      '....#aAhhhhhHHH#....','...#aAhhAAAaaAhH#...','..#aAhhAkkkkkkah#...',
      '..#AhhHkkakkkakH#...','..#hhhHkkakkkakH#...','...#hHHkkkNNnkk#..g.',
      '....#HhAAhhhhhh#..Ng','...#AhHAhgGggh#S#.sN','..#AhHH#hNNn#dSS#.sn',
      '..#hHH#S#hnn#Sd#Ggsn','.#AhH#dd#ggGgg#d#.sn','.#hH#dd#NnnnNn##..sN',
      '#AHH###hHHHHHhh#..Ng','#HHH#HhhH###Hhhh#.g.','#####Sdd#...#ddS#...','....####.....####...'],
    event:['...lllll...','..lvwwwvl..','.lvwVVVwvl.','lvwVl.lVwvl','lVvVl.lVwvl','.lll.lVwvl.','....lVwvl..','...lVwvl...','...lVvl....','....ll.....','...........','....lll....','...lvwvl...','...lVVVl...','....lll....'],
    idol:['...g...g...','..gygggyg..','..GgggggG..','.sSSSSSSSs.','.sSgySygSs.','.sSdddddSs.','..sSSSSSs..','.WSssgssSW.','WWSSgygSSWW','sSSSsgsSSSs','..SSSdSSS..','..sSSdSSs..','.sSSSdSSSs.','ggggggggggg'],
    well:['....t....t...','.t....W......','......t....W.','..sssssssss..','.sWWwwwwWWss.','sSUutWWttuUSs','sSSuTTTTTuSSs','.sSsSSsSSsSs.','.ddSSSdSSSdd.','.sSsdSSSdSSs.','.dSSSdSSSsSd.','SSSSSSSSSSSSS'],
    blood:['......r....','.....prr...','....pprrr..','...pprrrrR.','..prrrRRRR.','.ppprrgRRR.','.rrrgwwggR.','.RrgwwWsg..','..RgWWsg...','...gWsg....','...gsg.....','...gg......'],
    feather:['.........yyg','.......ygyyg','......ygggG.','....yyggyGG.','...ygggyG.G.','..ggggyGGG..','.gG.gyGGG...','.GggyGrR....','.GgyGr..R...','.ryGrrRR....','gyGR........','y...........'],
    ice:['..t...t..t..','...t.W.Wt...','.t.tWWWWt.t.','..WtTWWTtW..','.WWttWWttWW.','tTTWtWWtWTTt','.TTtWwwWtTT.','..uTtWWtTu..','...uTttTu...','....uTTu....','.....uu.....'],
    hourglass:['ggggggggggg','GwwwwwwwwwG','.WTttttttW.','.WuggggguW.','..WuGyGuW..','...WuGuW...','....WgW....','...WuGuW...','..WuuguuW..','.WuuuyuuuW.','.WugyygguW.','GgggggggggG','ggggggggggg'],
    rage:['..r.......r..','..pr..r..rp..','..rprrprrpr..','.rprppgpprpr.','rpprggyggrppr','rrrgyyyyygrrr','.RrgkkgkkgrR.','..RgggygggR..','...RggkggR...','....RgkgR....','.....RRR.....'],
    crown:['......t......','t....tWt....t','tt...tWt...tt','tWt..tWt..tWt','.tWt.tWt.tWt.','.tWWtWWWtWWt.','.TttttgttttT.','..TgggygggT..','..TtttgtttT..','..uuuuuuuuu..'],
    dice:['..wwwwwwww..','.wWWWWWWWWs.','wWddWWWWddWs','wWddWWWWddWs','wWWWWWWWWWWs','wWWWWddWWWWs','wWWWWddWWWWs','wWWWWWWWWWWs','wWddWWWWddWs','wWddWWWWddWs','.ssssssssss.','..SSSSSSSS..'],
    disk:['.uuuuuuuuuu..','uTWwwwwwwwTu.','uTWwwwwwwsTTu','uTssssssssTTu','uTTTTTTTTTTTu','uTuuuuuuuuuTu','uUsssssssssUu','uUsWWWWWWWsUu','uUsWsssssWsUu','uUsWWWWWWWsUu','uUsWsssssWsUu','uUsWWWWWWWsUu','.UUUUUUUUUUU.'],
    bag:['....ggggg....','...gn...ng...','..gNNNNNNNg..','.gNNgggggNNg.','.GNNNNNNNNNG.','.GnnnygynnnG.','nggggGGGggggn','NgnngggggnngN','nggnnnnnnnggn','nggNgNNNgNggn','nggNgnnngNggn','.GGGGGGGGGGG.'],
    rune:['......v......','.....vWv.....','..l..VVV..l..','..v...l...v..','.vWv..l..vWv.','..V...V...V..','...l.vWv.l...','....vWwwv....','.....vWv.....','....l.V.l....','..vV..l..Vv..','......v......','......V......'],
    twins:['w...........w','ww.........ww','sWW.......WWs','.sWW.....WWs.','..sWW...WWs..','...sWW.WWs...','....sWWWs....','..g..sWs..g..','...gWWsWsg...','...ng...gn...','..n..g.g..n..','.G.........G.'],
    staff:['.........v...','........vwV..','.......vwwVl.','.......vWVll.','......g.Vll.g','......gg...g.','.......gygg..','......ng.gg..','.....ng......','....Gg.......','...ng........','..ng.........','.gg..........','og...........'],
    mail:['..ss.....ss..','.sWWs...sWWs.','sWWsssSsssWWs','SSsWssgssWsSS','ddSsSSgSSsSdd','..sWsSgSsWs..','..SsWsSsWsS..','..SssWsWssS..','..SssSsSssS..','..ngggggggn..','..SssSsSssS..','..dddSSSddd..'],
    plate:['..dS.....Sd..','sSSSdd.ddSSSs','SSddSgggSddSS','dgSSdSgSdSSgd','dGddSdgdSddGd','..SdSdgdSdS..','..dSdSgSdSd..','..ddSgggSdd..','..dSddgddSd..','..ggggggggg..','.SddSdSdSddS.','.dddSSdSSddd.'],
    robe:['....vVVVl....','...vVLLLll...','...VlkkkLl...','..VlLkkkLLl..','.VllVvgvVlll.','VllLlgwgllLll','VlLLVlgllLLll','llLlVlglllLLl','lLLVVlglLllLl','g..VlLglLLl.g','..VllLglLLLl.','.VllLLglLLLll','.ggggggggggg.'],
    amber:['g.........g','Gg.......gG','.Gg.....gG.','..Gg...gG..','...GgggG...','....gyg....','...gyygG...','..gwwygGG..','..gyygGGo..','..GggGGoo..','...GgGoo...','....Goo....','.....o.....'],
    fang:['G.........G','.G.......G.','..g.....g..','...ggggg...','...RrprR...','...wwwws...','...wwwws...','....wwss...','....wws....','....ws.....','...ws......','..s........'],
    watch:['....ggg....','....g.g....','...ggggg...','.ggVVVVVgg.','.gVvVVVvVg.','gVVVVwVVVVg','gVVVVwVVVVg','gVvVVwwwvVg','gVVVVVVVVVg','.gVvVVVvVg.','.ggVVVVVgg.','...ggggg...'],
    sweep:['....ggggg...','..gg......G.','.gy..g......','gy..g......w','y..g......wW','y........wWs','g.......wWs.','G..g...wWs..','...gg.wWs...','.G..ggWs....','...nggg.....','..ng..gg....','.gg.........'],
    bash:['....ttt....','..ttWWWtt..','ttttWWWtttt','tTuuWtWuuTt','tTuWWtWWuTt','tTWWtttWWTt','tTuuWtWuuTt','.TuuwtWuuT.','.TTuWtwuuT.','..TTWtwTT..','...TTwTT...','....TTT....'],
    thorns:['.....w.....','..W..W..W..','..sW.W.Ws..','t..WsWsW..t','Tt..sWs..tT','.tttWWWttt.','..TuWWWuT..','..TuWuWuT..','...TuWuT...','....TuT....','.....T.....'],
    bolt:['..........vW','.......v.vww','........vwwv','....V..vwwV.','......vwwV..','...vVvwwVl..','....vwwVV..v','..VvwwVV...V','..VwwVV..V..','.VwvVV......','vVvV...l....','VV..........'],
    spread:['.v...v...v.','..V..V..V..','...v...v...','.....w.....','....www....','vV.wWyWw.Vv','....www....','.....w.....','...v...v...','..V..V..V..','.v...v...v.'],
    trader:['......########......','.....#vvVVVlll#.....','....#VvVlllllLl#....','...#VvVlLLLLlLLl#...','...#VvlLkkkkkLLl#...','..#VvLlkkkkkkkLLl#..','..#VlLkkgkkkgkkLl#..','..#VlLkkykkkykkLl#..','..#VLLkkkkkkkkkLL#..','...#gVlllLLLlllg#...','..#VggVVllllVVggl#..','.#VVllgggyyggglllL#.','.#VllLlLgyygLLlLLl#.','.#vlLLlLLggLLLlLLl#.','#VllLllLLggLLLlLLLl#','#VlgGllLLggLLLlgGll#','#lgygllLLggLLLlgygl#','.#NNnLlllgglllLnNN#.','..##lLLLlgglLLLl##..','...#gllLLggLLllg#...','...##############...'],
    knight:[
      '.........######........',
      '.......##pprrrR##......',
      '......#prrR##RrrR#.....',
      '......#rR#...#RrR#.....',
      '.......##.#######......',
      '........##yggGgGS##....',
      '......##WWwwgWssSSd#...',
      '.....#WWWwwWgWWssSSd#..',
      '.....#WWwWWWgWsssSSd#..',
      '.....#ssSSSSGggggggG#..',
      '.....#sSSddd#kkkkkk#...',
      '.....#sSSSdd#ktkktk#...',
      '.....#sSSSdd#ktkktk#...',
      '.....#dSSSddSdddddd#...',
      '...##r#dddddSSSSSd#....',
      '..#prrR#RRrrprrrR##...#',
      '.#rrRR#sSS#RRRgR#ds#.#w',
      '.#R#R#WWws#sSSSd#ss##wW',
      '#R#.##sssS#sSdddg##wWs#',
      '##..#dsSd#oooGgGb#gsS#.',
      '....#ddd#SSSSSSd#G#G#..',
      '.....###dSSd#dSSd#.#...',
      '.......#sSSd#dSss#.....',
      '.......#####.#####.....'
    ],
    slime:[
      '......######......',
      '....##aaAAAa##....',
      '...#awwaAAAAAh#...',
      '..#awaaAAAAAAAh#..',
      '.#aaAAAAAAAAAAhh#.',
      '.#aAAA###AA###hh#.',
      '#aAAAhkkAAAhkkAhh#',
      '#AAAhhkkAAAhkkAhh#',
      '#AAAhAAAAAAAAAhhh#',
      '#AAhhhhhhhhhhhhHH#',
      '.#hhhhhhHHHhhHHH#.',
      '..#######.######..'
    ],
    bat:[
      '##...................##',
      '#V##...............##V#',
      '#vVl##..#.....#..##lVv#',
      '#VVVll##V#...#V##llVVV#',
      '#Vllll#vVl###lVv#llllV#',
      '.#llLL#VlllllllV#LLll#.',
      '.#llL#VLlllllllLV#Lll#.',
      '..#lL#LLpkLLLkpLL#Ll#..',
      '..#L##LLrrLLLrrLL##L#..',
      '...#..#LLLwwwLLL#..#...',
      '.......##LwLwL##.......',
      '.........#####.........'
    ],
    skull:[
      '.....########....',
      '...##wwwwwwws##..',
      '..#wwwwwwwwwssS#.',
      '..#wwwwwwwwsssS#.',
      '..#wwwkwwwwkssS#.',
      '..#wkkkkwwkkkks#.',
      '..#wkrrkwskrrkS#.',
      '..#wkkkksskkkkS#.',
      '...#ssskkksssS#..',
      '#...#wsssssws#...',
      '#w#.#wkwwwkwS#...',
      '#wS#.########....',
      '#wS##SS#ss#SS#...',
      '#wS#sSd#dd#sSs#..',
      '.#G#d#wwwww#sd#..',
      '.#og#d#SSS#d##...',
      '.###.#SS#SS#.....',
      '.....#ws#sw#.....',
      '.....###.###.....'
    ],
    lord:[
      '.##...............##.',
      '.#w#.............#w#.',
      '.#yg#...........#gy#.',
      '.#ygG#...###...#Ggy#.',
      '.#GogG###rpr###GgoG#.',
      '..#GoG#VlrprlV#GoG#..',
      '...#o#VllgGgllV#o#...',
      '....#VllllgllllV#....',
      '....#llLkkgkkLll#....',
      '....#LLgrkkkrgLL#....',
      '....#LLkgkkkgkLL#....',
      '.####LLkkgggkkLL####.',
      '#rRRR#gLwkwkwLg#RRRr#',
      '#GgrRR#LLwwwLL#RRrgG#',
      '#rrRgLL##ggg##LLgRrr#',
      '.##oLLLggrprggLLLo##.',
      '.#llLLL#grprg#LLLll#.',
      '.#LLL##gLgrgLg##LLL#.',
      '.####ggggggggggg####.',
      '.#rrRLllL###LllLRrr#.',
      '#rrR#LLLl###lLLL#Rrr#',
      '####gggG#...#Gggg####',
      '...#####.....#####...'
    ],
    chest:[
      '..##############..',
      '.#ygggggggggggGg#.',
      '#ygNNgNNNNNNgNggG#',
      '#ggnngnnnnnngnggG#',
      '#GgnngnnnnnngngGG#',
      '#gggggggggggggggG#',
      '#obbbbygggggbbboG#',
      '#gnnngygkkgggnngG#',
      '#gnnngoGkkGognngG#',
      '#gnnngnoooongnngG#',
      '#GooogoooooogooGG#',
      '#ggggggggggggggGG#',
      '.################.'
    ],
    potion:[
      '....#####....',
      '....#NNn#....',
      '...#wwwws#...',
      '....#Wds#....',
      '...#wwdss#...',
      '..#wssppps#..',
      '.#wppprrrRs#.',
      '#wpwwrrrrrRS#',
      '#spwrrrrrrRS#',
      '#srrrrrrrRRS#',
      '#srrrrrrRRRS#',
      '.#SRRRRRRRS#.',
      '..#sSSSSSS#..',
      '...#######...'
    ],
    key:[
      '.........#####..',
      '........#wyygg#.',
      '.......#wyG#Ggg#',
      '.......#yg#.#gg#',
      '.......#ygG#Ggg#',
      '......#yyggggG#.',
      '.....#yyg#####..',
      '....#yyg#.......',
      '...#yyg#........',
      '..#yyggG#.......',
      '.#yyg#GG#.......',
      '#yygg###........',
      '.#gggg#.........',
      '..###G#.........',
      '.....#..........'
    ],
    sword:['..........#','.........#w','........#wW','.......#wWs','......#wWs#','.#...#wWs#.','.#g##wWs#..','..#ggWs#...','...#og#....','..#G##g#...','.#G#..##...','#g#........'],
    shield:['.....g.....','..gggyggg..','gyyyyyyyyyg','ggWsssssSgg','ggWsssssSgg','ggsssssSSgg','ggsssSSSSgg','.ggSSSSSgg.','..ggSSSgg..','...ggSgg...','....ggg....'],
    coin:['..GGGG..','.GyyggG.','GygGgGgG','GygGgGgG','GygGgGgG','GygGgGgG','.GggggG.','..GGGG..'],
    heart:['.rrr...rrr.','rwppr.rpprr','rprrrrrrrrr','rrrrrrrrrrR','rrrrrrrrrRR','.rrrrrrrRR.','..rrrrrRR..','...rrrRR...','....rRR....','.....R.....'],
    star:['.....g.....','....gyg....','....gyg....','...gywyg...','.ggywWWygg.','gyywWWWWyyg','.ggywWWygg.','...gyWyg...','....gyg....','....gyg....','.....g.....'],
    fire:['....y....','...gg....','...gyg...','..gyyg.g.','..gywgyg.','.ggwwwgg.','.gywwwyg.','.ggyyggg.','..ggggg..'],
    crystal:['....tt..','...tWt..','...tWT..','..tWTT..','..tWTu..','..tTTu..','..TTuu..','..Tuu...','..uuU...']
  };
  sprites.warden=sprites.skull.map(row=>row.replace(/[Ws]/g,'G').replace(/w/g,'y'));
  sprites.curse=sprites.chest.map(row=>row.replace(/[gG]/g,'V').replace(/N/g,'l'));
  const images = {};
  for (const [name,rows] of Object.entries(sprites)) {
    const img = document.createElement('canvas');
    img.width = Math.max(...rows.map(r=>r.length));
    img.height = rows.length;
    const c = img.getContext('2d');
    rows.forEach((row,y) => [...row].forEach((symbol,x) => {
      if (palette[symbol]) {
        c.fillStyle = palette[symbol];
        c.fillRect(x,y,1,1);
      }
    }));
    images[name] = img;
  }
  function draw(c, name, x, bottom, scale=1) {
    const s = images[name];
    c.drawImage(s,Math.round(x-s.width*scale/2),Math.round(bottom-s.height*scale),
      Math.round(s.width*scale),Math.round(s.height*scale));
  }
  function icon(canvas, name) {
    const c = canvas.getContext('2d'), s = images[name];
    canvas.width = canvas.height = Math.max(s.width,s.height);
    draw(c,name,canvas.width/2,(canvas.height+s.height)/2);
  }
  return {draw,icon};
})();
