/*
 * charge.c : processus de test pour le TP « Ordonnancement dans un système Linux ».
 *
 * Il consomme du CPU (boucle de calcul) et note les moments où il est
 * vraiment sur le processeur. Quand deux tours de boucle consécutifs sont
 * séparés de plus de SEUIL_US, c'est que l'ordonnanceur l'a retiré du CPU :
 * on ferme alors le segment en cours. On obtient ainsi le diagramme de Gantt
 * réel du processus.
 *
 * Usage :
 *   charge -n NOM -r RAFALES [-t T0_NS] [-a DECALAGE_MS]
 *     -n NOM      nom affiché dans les résultats
 *     -r RAFALES  rafales en ms, séparées par des virgules : CPU,E/S,CPU,...
 *                 (comme dans le jeu). 0 seul = calcul sans fin.
 *     -t T0_NS    origine des temps commune (CLOCK_MONOTONIC, en ns)
 *     -a MS       attendre MS ms après T0 avant de démarrer (date d'arrivée)
 *
 * Sortie (stdout), une ligne par segment passé sur le CPU :
 *   SEG NOM debut_ms fin_ms
 * puis une ligne de bilan :
 *   FIN NOM arrivee_ms fin_ms cpu_ms changements_volontaires changements_forces
 */
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <sys/resource.h>

#define SEUIL_US 300      /* trou au-delà duquel on considère qu'on a perdu le CPU */
#define MAX_SEG 100000

static long long maintenant_ns(clockid_t horloge) {
    struct timespec ts;
    clock_gettime(horloge, &ts);
    return (long long)ts.tv_sec * 1000000000LL + ts.tv_nsec;
}

static long long t0;
static const char *nom = "P";
static long long seg_debut[MAX_SEG], seg_fin[MAX_SEG];
static int nb_seg = 0;

/* Calcule pendant `ms` millisecondes de temps CPU, en relevant les segments. */
static void calculer(long long ms) {
    long long cpu_depart = maintenant_ns(CLOCK_THREAD_CPUTIME_ID);
    long long precedent = maintenant_ns(CLOCK_MONOTONIC);
    long long debut = precedent;
    volatile unsigned long x = 0;
    for (;;) {
        for (int i = 0; i < 2000; i++) x += i * 7;   /* un peu de travail */
        long long t = maintenant_ns(CLOCK_MONOTONIC);
        if (t - precedent > SEUIL_US * 1000LL) {       /* on a été préempté */
            if (nb_seg < MAX_SEG) { seg_debut[nb_seg] = debut; seg_fin[nb_seg] = precedent; nb_seg++; }
            debut = t;
        }
        precedent = t;
        if (ms > 0 && maintenant_ns(CLOCK_THREAD_CPUTIME_ID) - cpu_depart >= ms * 1000000LL) break;
    }
    if (nb_seg < MAX_SEG) { seg_debut[nb_seg] = debut; seg_fin[nb_seg] = precedent; nb_seg++; }
}

int main(int argc, char **argv) {
    char *rafales = "0";
    long long arrivee_ms = 0;
    t0 = 0;
    int c;
    while ((c = getopt(argc, argv, "n:r:t:a:")) != -1) {
        if (c == 'n') nom = optarg;
        else if (c == 'r') rafales = optarg;
        else if (c == 't') t0 = atoll(optarg);
        else if (c == 'a') arrivee_ms = atoll(optarg);
    }
    if (t0 == 0) t0 = maintenant_ns(CLOCK_MONOTONIC);

    /* Attendre la date d'arrivée */
    long long cible = t0 + arrivee_ms * 1000000LL;
    while (maintenant_ns(CLOCK_MONOTONIC) < cible) {
        long long reste = cible - maintenant_ns(CLOCK_MONOTONIC);
        struct timespec d = { reste / 1000000000LL, reste % 1000000000LL };
        if (reste > 0) nanosleep(&d, NULL);
    }
    long long arrivee_reelle = maintenant_ns(CLOCK_MONOTONIC);

    /* Rafales : CPU, E/S, CPU, ... (E/S simulée par un sommeil = processus bloqué) */
    char *copie = strdup(rafales), *morceau, *ctx;
    int k = 0;
    for (morceau = strtok_r(copie, ",", &ctx); morceau; morceau = strtok_r(NULL, ",", &ctx), k++) {
        long long ms = atoll(morceau);
        if (k % 2 == 0) calculer(ms);
        else { struct timespec d = { ms / 1000, (ms % 1000) * 1000000L }; nanosleep(&d, NULL); }
    }

    long long fin = maintenant_ns(CLOCK_MONOTONIC);
    struct rusage ru;
    getrusage(RUSAGE_SELF, &ru);
    long long cpu = (long long)(ru.ru_utime.tv_sec + ru.ru_stime.tv_sec) * 1000 + (ru.ru_utime.tv_usec + ru.ru_stime.tv_usec) / 1000;
    for (int i = 0; i < nb_seg; i++)
        printf("SEG %s %.1f %.1f\n", nom, (seg_debut[i] - t0) / 1e6, (seg_fin[i] - t0) / 1e6);
    printf("FIN %s %.1f %.1f %lld %ld %ld\n", nom, (arrivee_reelle - t0) / 1e6, (fin - t0) / 1e6, cpu, ru.ru_nvcsw, ru.ru_nivcsw);
    return 0;
}
