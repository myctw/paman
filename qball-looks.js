// 職棒背號王的球員長相,一隊一段、一人一行:背號 特徵…(沒寫到的背號,長相由程式自動分配)
// 數字:s 膚色、h 髮色、f 鬍子顏色、g 後面長髮的顏色(沒寫就跟頭髮一樣)、w 臉寬%、j 下巴(正 = 尖、長,負 = 方)、b 眉毛粗細/斜度(正 = 往眉心壓低)、l 眉毛長度%、e 眼睛大小%、x 耳朵大小%、u 體型%、o 痣的位置 x,y
// 頭髮:tail 後頸露出一點、long 及肩、curl 及肩捲髮、spike 往外翹、dread 長辮子、side 耳上蓬、bang 瀏海、braid 小辮子、trim 鬢角剃短、band 帽子下有頭帶
// 鬍子:stub 鬍渣、tash 小鬍子、mus 濃鬍子、tuft 下巴一小撮、goat 山羊鬍、ring 連到嘴邊的山羊鬍、strap 沿著下巴的鬍子、fade 短落腮鬍、full 落腮鬍、big 大落腮鬍
// 嘴:tooth 露齒笑、soft 微笑、flat 抿嘴、small 小嘴、lips 厚唇、down 嘴角往下、smirk 歪嘴笑、kiss 嘟嘴
// 其他:narrow 細長眼、lines 法令紋、blush 臉頰紅、freckle 雀斑、visor 運動眼鏡、glass 粗框眼鏡、rim 細圓框眼鏡、light 淺色眼睛
const QLK = {
0: `
0 s3 w103 b4/-1 e95 x105 trim lips
1 s0 w105 j-2 b4.6/1 l110 e88 u112 tail small
2 s3 w99 j4 b3.4/1 e92 x112 trim soft
4 s1 w93 j9 b4/1 l85 e88 x112 lips
6 s0 w98 j3 b3.8/0 e84 x104 narrow blush flat
7 s3 w94 j8 b3.2/0 e92 trim goat tash stub lines flat
9 s1 w98 b4.2/2 e90 x105 narrow lines down
11 s1 w99 j6 b3.6/0 e90 narrow tail lips
12 s1 w98 j2 b3.6/1 e82 x106 flat
13 s3 w100 b3.4/1 e92 o-14,12 tail lips
14 s1 w101 b2.8/0 e90 x105 narrow trim flat
15 s1 w94 j8 b3.4/1 e85 lines down
17 s1 w98 j5 b3.6/-1 e98 lips
19 s0 w106 j-2 b3/-1 e90 u110 narrow lines blush down
20 s1 w106 j-3 b4.2/-2 e100 u112 lips
21 s3 w102 b3.4/0 e96 bang narrow stub lines flat
25 s3 w107 j-3 b3.4/2 e80 u118 tash lips
27 s0 w98 j3 b4.2/0 e88 trim small
28 s3 w102 b3.6/0 e88 x108 narrow lips
29 s2 w108 j-3 b3/-1 e88 u118 trim narrow tuft lips
30 s1 w98 b4.4/2 e92 trim strap goat tash down
32 s3 w99 b5/2 e92 trim narrow mus fade down
33 s1 w96 b3.6/0 e95 tail narrow lines down
34 s2 w98 b4.4/0 e100 trim dread full lips
35 s1 w97 j2 b3.6/1 e82 x108 narrow small
37 s1 w94 j8 b3/1 e92 x106 narrow lips
38 s1 w100 j3 b3/0 e85 tail soft
39 s1 w102 b3/0 e88 narrow side lines flat
41 s1 w96 j3 b3.4/0 e95 x106 glass small
43 s0 w99 b2.6/0 e80 x112 soft
44 s1 w106 j-2 b3.8/2 e80 u118 lips
46 s4 w100 g4 b3/0 e98 u120 trim dread narrow lines fade lips
47 s1 w96 j6 b3/-1 e92 x106 narrow lips
48 s1 w98 b3.4/-1 e95 x102 blush soft
49 s3 w99 j5 b4.6/0 l112 e98 x106 tash narrow soft
50 s0 w105 b4.4/0 e90 x104 bang flat
52 s1 w98 j3 b3/1 e98 x112 trim lips
54 s1 w93 j9 b3.6/0 e90 x104 small
55 s0 w96 j7 b3.2/0 e95 long narrow flat
56 s0 w100 j4 b3.6/1 e85 blush flat
58 s1 w101 b3/0 e88 narrow lips
59 s2 w101 j2 b3.6/0 e98 x116 o21,14 lips
60 s1 w98 j7 b4/2 e92 soft
61 s3 w102 b3/0 e92 x106 narrow stub lines lips
62 s3 w102 j-2 b3.8/1 e90 tail narrow lines flat
64 s1 w102 b4/2 e88 soft
65 s0 w95 j5 b3/0 e95 spike narrow lines down
66 s1 w101 b3/0 e84 x112 narrow lips
68 s1 w95 j6 b3.2/0 e92 x106 trim lips
69 s1 w104 b4.2/2 e85 u112 tail soft
70 s5 h1 f4 w101 b3.6/0 e80 u112 curl full blush tooth
71 s1 w97 j6 b2.4/-1 e92 x106 tail narrow lips
72 s3 w100 b3.4/2 e95 x106 small
73 s1 w99 j3 b3.6/-1 e92 small
74 s0 w103 b3.8/0 e92 x112 trim narrow down
75 s1 w97 b3.4/1 l90 e98 x106 side down
79 s1 w101 b3.4/1 e95 narrow lines smirk
81 s0 w97 j5 b3/0 e80 x104 narrow lips
83 s1 w97 j6 b3.2/0 e88 x104 flat
84 s0 w91 j8 b3.4/0 e95 x118 small
85 s1 w101 b4.4/1 l108 e100 spike soft
88 s1 w103 b5/1 e86 u110 narrow flat
89 s1 w103 b3.6/1 e95 u115 soft
90 s5 w99 b3/0 e86 x106 narrow side lips
91 s1 w95 j7 b3.6/3 e95 x112 down
92 s3 w94 j6 b4.4/3 e92 x104 o15,14 tail lips
94 s3 w101 b4/0 l108 e98 x108 flat
97 s1 w106 j-2 b3/0 e92 u115 narrow tash lips
98 s3 w99 j2 b3.8/2 e92 tail narrow stub lips`,
1: `
0 s0 w98 j5 b3.6/0 e98 side soft
00 s1 w98 j4 b3.4/0 e88 x106 trim stub soft
1 s0 w98 b4/2 l95 e100 x104 trim soft
2 s0 w97 j6 b3.2/-1 e92 x110 trim down
4 s1 g2 w100 b4/1 e88 x104 dread tooth
5 s0 w96 j6 b2.8/0 e92 narrow flat
6 s3 w96 j6 b3.2/1 e98 x108 blush lips
7 s0 w106 j-1 b3/0 e85 u112 blush small
9 s0 w98 j3 b2.6/0 e95 side lips
10 s5 w100 b5/0 e100 x104 big tooth
11 s0 w98 j4 b4.6/0 l108 e90 side stub soft
13 s0 w94 j6 b2.8/0 e88 x104 long flat
14 s0 w95 j5 b3.8/1 e88 long narrow tash stub flat
15 s1 w97 j5 b4.2/1 e78 x108 bang soft
16 s0 w106 j-2 b3/0 e88 u118 blush tash flat
17 s1 w97 j4 b3.6/1 e85 x104 tash lips
20 s3 w101 b4.2/1 e90 spike narrow lines stub soft
21 s1 w98 b4.4/0 e96 x104 lines soft
22 s0 w101 b4/1 e86 x106 trim lines soft
23 s1 w97 j3 b3.4/0 e100 side lips
24 s1 w103 b3/1 e78 u108 blush small
25 s1 w93 j8 b3.2/0 e98 x104 trim tooth
26 s3 w98 b4.4/1 e92 x104 narrow flat
33 s5 h1 w95 b3.6/0 e85 trim full light lines tooth
34 s0 g4 w94 j8 b3/0 e96 x106 long freckle flat
36 s1 w107 j-2 b3/2 e75 u118 blush lips
37 s5 h1 w97 b3.4/-1 e92 trim full light down
39 s1 w97 j3 b4/0 e86 x106 lines soft
40 s1 w94 j8 b3.4/0 e86 o-12,16 side soft
41 s1 w100 b3.4/2 e92 x106 narrow down
42 s1 w96 j5 b3.4/2 e92 x104 side narrow blush down
44 s1 f1 w99 b4/0 e86 x106 side mus tooth
45 s0 w108 j-3 b3/0 e84 u120 side narrow blush small
46 s1 w97 j5 b3.2/0 e98 x104 soft
48 s1 w98 b3.8/1 e82 x106 stub soft
50 s3 w95 j7 b3.6/1 e95 x110 flat
51 s0 w98 j3 b2.8/1 e90 x104 long narrow blush lips
52 s5 w102 b3/1 e84 u108 trim big light lines tooth
54 s3 w97 j3 b4.2/0 e92 curl soft
55 s1 w100 b3.4/1 e88 fade down
56 s1 w97 j3 b3.4/0 e88 x104 side lips
57 s1 w97 j3 b3.8/0 e100 x108 lines soft
58 s1 w96 j6 b3.6/1 e88 x118 tooth
59 s1 w97 j3 b3/1 e90 x108 side down
61 s1 w98 j3 b3.2/1 e92 x112 trim narrow lines soft
63 s0 w99 b3.6/0 e98 x108 trim lines tooth
65 s1 w98 b2.8/0 e92 tail narrow lines stub freckle soft
67 s1 w98 j3 b3.4/1 e80 x112 trim lips
70 s3 w97 j3 b4/1 e82 x106 trim tooth
71 s0 w98 j2 b3/-1 e90 x118 trim stub flat
72 s1 w95 j6 b3.8/0 e80 x106 flat
73 s0 w103 b4.4/0 e80 bang rim tuft stub down
74 s1 w98 b3.6/1 e92 tash flat
77 s2 w106 j-2 b4/1 e92 x110 u118 trim lines kiss
78 s3 w94 j6 b3.4/-1 e122 x108 soft
81 s1 w97 j3 b4.4/0 e98 x110 trim stub tooth
82 s3 w95 j5 b4.4/0 e90 x106 bang tooth
88 s0 w97 j2 b4.2/1 e98 soft
90 s1 w108 j-2 b3.4/2 e84 x104 u122 trim narrow lines lips
95 s6 w101 b4.2/0 e95 x110 u112 trim big mus soft
99 s1 w99 b3.4/0 l108 e92 trim narrow tash goat soft`,
2: `
0 s0 w104 b2.8/1 e80 tail tooth
00 s0 w100 b3.4/1 e95 o-15,11 bang lips
1 s3 j6 w98 b4/2 e100 x105 flat
2 s0 w102 b4.2/1 e88 soft blush
3 s0 j-4 w108 b2.8/0 e75 u115 long flat
5 s0 j6 w98 b4.8/2 e95 x105 soft
6 s0 j6 w97 b4.8/0 l115 e88 x112 soft
7 s1 j-4 w108 b3.6/1 e85 u115 blush flat
8 s1 j-4 w106 b3.8/0 e80 u115 tooth narrow stub
9 s0 j9 h1 w95 b3.2/0 e90 o13,15 curl band tooth
11 s0 j-4 w106 b2.6/0 e75 u115 blush freckle flat trim
12 s1 j9 w95 b3.4/0 e78 x112 trim flat
14 s3 j6 w97 b3.6/1 e90 x110 tooth
15 s1 j9 w96 b5/2 l112 e110 x108 stub trim lines smirk
16 s2 j-4 w112 b4.6/0 e100 u125 stub tash trim narrow flat
17 s0 j12 w93 b3/-1 e75 x120 u90 bang narrow tooth
18 s0 w100 b3.8/0 e80 tooth
19 s1 j6 w99 b4.6/0 e98 x108 o18,9 soft
20 s5 j9 w97 b5/1 e100 curl full lines tooth
21 s3 j9 w95 b5.2/0 l112 e100 tail small
22 s1 w100 b4/1 e92 x108 trim flat
23 s5 j-4 h1 w98 b4/2 e95 trim big light flat
24 s0 w104 b2.8/0 e70 narrow tooth
27 s0 j12 w88 b3.2/1 e95 x108 u88 tail soft
28 s1 j6 w97 b4.4/1 l110 e92 x108 trim lines soft
29 s2 j-4 w110 b5/0 e95 u120 bang tuft tash lips
31 s3 j9 w96 b3.4/0 e112 x110 smirk
33 s0 j-4 w110 b4.6/1 l88 e75 u120 blush stub soft
34 s1 j9 w98 b3.6/0 e85 flat
35 s1 w102 b3.6/-1 e88 side stub lines tooth
36 s3 j6 w97 b4/0 e95 x108 trim lines flat
38 s0 w101 b4.4/1 e85 blush flat
39 s1 j9 w96 b3.6/0 e92 x108 o-14,13 trim soft
40 s3 j6 w98 b4.4/1 e90 x110 bang tash lips
44 s1 j9 w93 b3.8/2 e92 x118 u92 trim soft
46 s2 j-4 w110 b4/-2 e91 u120 goat narrow lines flat
48 s0 j9 w96 b4.8/1 l110 e105 long soft
49 s3 j-4 w104 b4.2/2 e90 u115 trim goat lips
53 s3 j12 w93 b3.8/0 e100 u90 tail small
54 s0 w98 b4.6/1 e85 x108 blush tooth
55 s1 w101 b2.8/0 e80 narrow soft
56 s0 j9 w97 b5.2/0 l108 e80 u90 soft
57 s1 j9 w97 b2.8/0 e90 x114 trim small
58 s1 j6 w97 b2.8/0 e75 x108 trim narrow smirk
60 s0 j-4 w108 b3.2/2 e70 u115 tail narrow tooth
61 s1 j6 w98 b3/1 e95 spike stub blush smirk
62 s1 j-4 w108 b4.4/0 e92 x105 u115 bang soft
63 s1 w102 b4.8/0 l110 e100 x108 lips
64 s1 w102 b4/0 e75 stub tooth
65 s0 j-4 w108 b3.2/5 e100 u115 soft
66 s0 j9 w94 b4.4/0 e85 x115 u92 soft
69 s2 w102 b4.4/0 e92 o-15,9 stub lips
70 s5 h4 w94 b3/0 e92 x110 trim full light flat
74 s6 j6 w97 b2.8/0 e90 trim stub lines tooth
75 s0 w104 b5.2/0 l108 e95 u110 curl flat
76 s0 w103 b3.8/1 e90 soft
77 s0 j6 w100 b3/0 e75 tail visor tooth
79 s3 w96 b5.6/1 l112 e100 side stub lines flat
80 s0 j-4 w109 b4.6/0 e75 u120 stub soft
81 s1 w101 b4.6/2 e90 x108 trim soft
82 s0 j6 w99 b3/0 e80 narrow flat
83 s1 j9 w97 b3.8/0 e85 lips
84 s4 w103 b3.8/0 e95 u115 trim ring tooth
85 s3 j6 w98 b3.8/2 e85 tooth
88 s3 j6 w98 b3.4/0 e90 x110 flat
89 s3 j-4 w108 b4.6/1 e90 u115 soft
92 s1 j-4 w108 b2.4/0 e64 u115 trim narrow small
94 s1 j12 w92 b4.2/0 l110 e108 x118 u90 o-17,9 side soft
95 s3 w104 b4/1 e80 braid tooth
97 s1 j9 w98 b3.6/0 e85 x114 trim tooth
98 s0 j12 w92 b4/0 e100 x112 u92 trim small`,
3: `
0 s1 w98 j4 b3.6/1 e98 x106 flat
00 s1 w98 j4 b4/0 e94 trim narrow goat tash soft
1 s1 w96 j6 b3/0 e80 trim lines stub tooth
2 s3 w102 b4.6/2 e84 u110 bang narrow tash stub tooth
3 s3 w98 b2.8/0 e84 side narrow lines stub tooth
4 s3 w98 j3 b4.2/0 e102 trim tooth
5 s1 w99 b3/1 e88 trim narrow soft
6 s3 w96 j5 b3.6/0 e92 tail narrow tash tooth
7 s1 w98 b4.4/1 e90 side fade flat
9 s3 w96 j7 b3/0 e92 x104 small
10 s1 w95 j6 b4/0 e84 x112 narrow blush soft
12 s1 w98 b2.6/2 e84 trim narrow lines tooth
13 s1 w107 j-2 b3/-1 e98 u120 trim lines flat
14 s0 w101 b3/1 e82 narrow blush lips
15 s3 g1 w99 b4/0 e98 tail bang tash tuft lips
16 s1 w97 j5 b4.2/0 e92 tail tooth
17 s1 w101 b3.2/1 e80 bang blush tooth
18 s1 w98 j2 b4.2/2 e84 long narrow lines tooth
19 s1 h1 w99 b3/1 e95 tail lips
21 s1 w98 j3 b3/0 e90 x104 lines tooth
22 s1 w96 j6 b3.2/2 e90 trim lines tooth
23 s1 w101 b2.8/1 e88 tail narrow blush soft
24 s3 w98 j4 b4/1 e88 x104 bang soft
25 s1 w97 b3.8/0 e95 trim narrow stub lines tooth
29 s1 w98 b4/0 e94 trim narrow tash tooth
31 s3 w97 j2 b5/1 e88 x104 trim tooth
32 s1 w107 j-2 b2.8/1 e84 u120 narrow lines tuft tooth
33 s3 w98 b4/0 e98 o15,21 trim tooth
34 s1 w100 b3.2/0 e100 o-19,11 lips
35 s1 w95 j6 b3.6/2 e84 x104 trim narrow tooth
37 s1 w99 b3.2/1 e85 x106 trim tooth
38 s3 w101 b4.4/0 e96 u110 narrow lines goat tash soft
43 s1 w96 j6 b4/1 l108 e82 x108 tooth
44 s1 w99 b4.8/1 e92 x106 trim mus full tooth
46 s1 w101 j2 b3.6/2 e86 trim narrow flat
47 s1 w100 b3.2/1 e82 trim blush tooth
48 s1 w102 b3.6/1 e70 u110 trim blush tooth
49 s5 h1 w100 b3/0 e90 u112 long big light tooth
50 s1 w98 j2 b2.4/0 e95 trim tooth
54 s1 w99 b5/0 e95 x106 trim big tooth
55 s5 w97 b5/1 e92 x104 trim full blush soft
56 s1 w97 j6 b4.2/1 l90 e92 tooth
57 s1 w99 b2.4/0 e92 x104 trim narrow lines tooth
58 s1 w96 j6 b3.2/3 e85 lines tooth
60 s1 w104 b4/1 e88 u112 trim narrow blush soft
61 s1 w105 b3.4/-1 e94 u118 lines tooth
62 s1 w93 j7 b3.8/0 e88 x106 lines tooth
63 s3 w97 j3 b3.6/0 e100 x104 trim blush tooth
64 s3 w95 j7 b4.4/1 e90 x106 tooth
65 s1 w97 b4.4/0 e88 x104 trim lines blush tooth
66 s1 w98 j5 b3.2/0 e95 long tash lips
67 s1 w98 b3.4/0 e90 trim narrow stub tooth
69 s0 g1 w103 b2.6/1 e88 u112 long lines blush soft
71 s0 blush w99 b5/1 e80 trim lines tooth
72 s1 w98 j3 b2.6/-1 e98 x104 o-17,11 side soft
73 s3 w108 j-3 b3.4/1 e82 u120 down
74 s1 w95 j7 b3.4/1 e84 narrow soft
75 s1 w98 b3.4/0 e72 curl narrow lines tash tooth
76 s1 w98 j6 b3.6/1 e88 tooth
77 s3 w98 b3.4/1 e86 trim lines tooth
78 s3 w96 j3 b5/1 l108 e98 x104 trim flat
80 s1 w99 b2.6/2 e85 x104 o14,22 tooth
81 s1 w99 b3.4/0 e86 trim narrow blush tooth
82 s3 w101 b3.4/1 e90 tail lines tash tooth
83 s1 w100 b4.4/2 e86 long tooth
84 s3 w98 j5 b3.4/0 e90 x104 soft
85 s0 w94 j7 b3/1 e84 x104 trim narrow lines blush tooth
89 s2 w98 b4.8/2 e90 x104 trim lines tooth
91 s1 w105 j-1 b4/2 l95 e82 u118 trim stub tooth
93 s1 w99 j3 b3.2/2 e92 blush tooth
94 s1 w95 j3 b5.2/1 l115 e90 o-18,13 lines flat
95 s1 w98 b3.6/1 e90 trim tooth
96 s1 w98 j4 b3.6/0 e85 o-15,12 tail blush tooth
97 s3 w97 b3.6/0 e86 x104 lines tooth
98 s1 w101 b4/0 e84 u110 side stub lines blush tooth
99 s3 w100 b3.2/1 e92 dread band lines tooth`,
4: `
0 s1 w98 j4 b3.6/0 e86 x108 trim tooth
00 s3 w98 j4 b3.8/1 e92 lips
1 s0 w96 j6 b3.8/1 e95 x104 lips
3 s1 w92 j9 b3.6/1 e95 x112 trim flat
5 s1 w101 b2.4/0 e90 x104 trim small
6 s1 w96 j7 b3.8/2 e92 x110 trim small
7 s1 w98 b3/0 e108 x106 side lines down
8 s3 w97 j5 b4.2/1 e84 tail lines soft
9 s1 w99 j3 b3.8/1 e88 narrow lips
10 s0 w98 j4 b3.2/0 e85 x106 blush lips
11 s1 w97 j4 b4.4/1 e90 x104 side flat
12 s3 w101 b4.6/0 e90 small
13 s1 w96 j6 b3.8/1 e86 x108 down
14 s1 w98 b4.2/0 e98 x104 lips
15 s1 w102 b3.4/0 e90 x104 u110 small
16 s3 w97 j5 b4/2 e88 x104 soft
17 s0 w100 j2 b5/1 e92 trim flat
18 s0 w98 j3 b3.6/1 e95 lips
19 s0 w102 b4.6/0 e88 u110 trim narrow down
20 s0 w98 b2.8/0 e95 trim small
22 s1 w99 b3.2/1 e92 x106 trim lips
24 s0 w95 j3 b2.8/-1 e90 x104 side narrow lips
25 s1 w97 j4 b3.8/2 e94 x104 lips
26 s0 w101 b3.6/1 e90 trim blush lips
27 s1 w98 j2 b2.6/0 e88 x104 narrow lips
28 s0 w95 j5 b4.8/1 e96 tail lips
29 s1 g1 w101 b3.4/1 e94 spike tash lips
30 s5 f1 w97 b4/1 e86 x110 trim big mus flat
31 s1 w96 j5 b3.6/0 e92 x106 bang flat
32 s3 w101 b3.8/2 e86 x106 lips
33 s0 w104 j-1 b3.4/1 e80 u115 side soft
36 s0 w96 j4 b3.6/1 e90 x120 small
37 s1 w96 j4 b3.4/0 e96 x108 soft
39 s1 w98 j2 b3.6/1 e95 x108 down
40 s5 h1 w97 b3/2 e88 x112 trim fade light down
41 s1 w103 b3/0 e86 u115 curl goat tash small
42 s3 w95 j7 b4/0 e90 x106 soft
43 s1 w97 j4 b3.6/0 e92 x106 trim small
44 s1 w101 b4.4/2 e88 u110 narrow flat
45 s1 w96 j2 b3/0 e95 long small
46 s1 w101 b3.8/2 l90 e82 x104 lips
47 s3 w98 b3.6/0 e82 tail glass soft
48 s3 w96 j6 b3.8/1 e84 x110 tooth
49 s1 g1 w98 b5.2/0 l112 e88 long lips
50 s3 w98 j-2 b3.8/0 e82 trim lines soft
52 s1 w101 b3/1 e92 u110 tail lips
54 s0 w98 j4 b3.4/1 e92 x106 small
55 s3 w103 b3/1 e82 u110 trim flat
56 s1 w98 j3 b5.2/0 e104 small
57 s0 w97 j3 b3.2/0 e88 x106 lips
59 s0 w102 b2.6/0 e100 u110 trim lines flat
60 s2 w106 j-2 b3.6/0 e90 u122 lines down
62 s3 w98 b4/2 e88 x106 lines flat
64 s0 w97 j3 b3.2/0 e88 bang narrow soft
66 s0 w98 j3 b3/0 e88 x108 trim narrow flat
67 s1 w106 j-2 b4.4/2 e78 u122 trim blush flat
69 s1 w98 j4 b4/0 e92 trim small
70 s3 w98 j2 b4.8/1 e92 x104 tash flat
71 s1 w98 j3 b3/1 e92 x106 trim lips
74 s0 w101 b3.2/2 e90 x104 down
79 s1 w94 j7 b3.4/0 e92 x110 trim lips
84 s0 w95 j6 b3.4/0 e92 x118 small
85 s3 w98 j3 b4.2/2 e82 x104 tooth
88 s0 w98 j2 b3.6/1 e92 trim lines down
90 s0 w99 b2.6/0 e88 x104 trim narrow small
93 s1 w98 b3.2/1 e92 x104 trim lips
94 s3 w97 b5/1 l108 e96 trim strap goat tash lips
98 s5 h1 w97 j3 b3.4/0 e84 x110 trim light lines blush tooth`,
5: `
0 s1 w98 b3.2/0 e86 tail bang small
00 s1 w94 j6 b3.6/0 e84 x108 small
2 s1 w102 b3/1 e90 u112 trim lips
4 s1 w100 b4.8/0 l108 e86 trim stub small
5 s3 w97 j5 b4/0 e104 x104 tash lips
6 s1 w101 b3.2/-1 e102 long tash flat
7 s1 w98 b3.4/2 e82 x106 trim soft
8 s1 w98 j3 b4/0 l108 e94 narrow tash lips
9 s1 w101 b2.6/0 e94 u115 trim soft
10 s0 w101 b3/0 e92 curl lips
12 s1 w98 b2.6/0 e90 x112 trim stub lines freckle lips
13 s3 w98 b3.4/0 e88 tail lines tooth
14 s2 w99 b4.4/0 e100 trim lips
15 s1 w96 j4 b3.2/0 e86 x108 trim tooth
16 s3 w95 j6 b4/2 e92 soft
17 s1 w104 b3.6/1 e88 u118 narrow stub lines flat
19 s1 w99 b4.6/-1 e92 u108 down
20 s1 w94 j7 b3.2/0 e98 soft
21 s1 w99 b3.6/0 e94 o19,14 small
23 s1 w97 j2 b3.4/1 e88 trim stub tash tuft soft
24 s1 w95 j5 b3.4/0 l108 e94 x104 long tash lips
25 s1 w98 j2 b3/1 e80 x106 narrow tooth
26 s2 w100 b3.4/0 e98 u108 o-17,13 trim small
27 s2 w101 b4.6/2 e80 u115 trim stub lips
28 s0 w98 b3.4/0 e92 side narrow lines small
29 s1 w98 j3 b3.4/0 l88 e86 x106 narrow small
30 s1 w95 j5 b3/1 e94 x106 tail narrow stub flat
31 s3 w104 b4.4/1 e92 u118 small
32 s1 w98 j3 b4.4/0 e92 x94 trim smirk
33 s1 w103 b3.4/0 e94 u115 o-19,12 tash smirk
35 s1 w98 b3.4/1 e86 curl lines freckle tooth
36 s3 w97 j3 b3.2/1 e88 tash lips
37 s1 w98 j-1 b3/1 e94 bang narrow freckle small
38 s1 w97 j5 b3.4/0 e84 tooth
39 s1 w102 b3.2/-1 e86 u115 side freckle soft
40 s1 w98 b3/1 e88 x104 trim blush freckle small
41 s1 w98 j3 b3.2/1 e92 x112 trim lines lips
42 s5 w105 b4/0 e84 u125 trim big mus light tooth
43 s1 w91 j8 b3.6/2 e95 x108 small
44 s1 w98 b2.8/0 e88 trim narrow tash soft
45 s1 w98 j4 b3.4/1 e94 x110 small
46 s1 w100 b3.4/1 e84 u110 trim lips
48 s0 w97 b3.2/0 e90 long freckle soft
49 s3 w97 j4 b4.2/1 e88 narrow lips
50 s5 h1 w98 b2.6/0 e88 trim stub light soft
52 s3 w100 b4/0 e90 trim lines flat
53 s3 w96 j4 b4.4/0 e90 x114 lips
54 s3 w97 j2 b4.4/0 e92 lips
57 s1 w100 b4/1 e96 tail tooth
58 s1 w102 b3.2/1 e86 u112 trim soft
59 s1 w100 b4/2 e72 o9,22 long narrow tooth
60 s1 w100 b2.8/0 e90 u110 tail bang narrow blush lips
62 s1 w95 j5 b4.6/2 e86 lips
63 s3 w103 b4/1 e90 u118 bang small
64 s1 w102 b3.2/0 e86 u110 side soft
65 s1 w97 b3/0 e84 x106 lines soft
66 s3 w95 j3 b3.4/0 e90 x104 long narrow tash lips
67 s1 w103 b3/1 e82 u110 soft
69 s1 w98 b4.2/1 e88 x106 tash freckle lips
73 s3 w97 j2 b4.2/1 e94 x110 trim tooth
74 s1 w100 b3.4/1 e84 x104 lips
75 s0 w98 j2 b4.2/1 e84 down
76 s1 w98 b3.6/0 e92 side down
78 s1 w97 j3 b4.6/1 e86 long tash stub flat
79 s3 w95 b3.8/0 e98 trim narrow stub flat
84 s1 w105 j-2 b3.8/1 e78 u122 curl blush freckle tooth
86 s1 w98 j2 b3/0 e92 x94 narrow down
87 s5 h1 w95 b3.6/0 e86 curl mus goat light flat
88 s2 w100 b5/1 e98 u110 x92 trim strap goat tash flat
90 s1 w97 j3 b3/0 e94 x94 narrow flat
93 s1 w100 b3.2/2 e80 u112 tooth
95 s1 w102 b2.8/0 e90 u108 tail bang narrow lines freckle lips`
};
